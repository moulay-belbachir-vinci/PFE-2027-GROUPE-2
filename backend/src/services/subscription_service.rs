use chrono::Utc;
use uuid::Uuid;

use crate::errors::AppError;
use crate::models::formula::Formula;
use crate::models::payment::{PaymentStatus, PaymentType};
use crate::models::subscription::{Subscription, SubscriptionStatus};
use crate::repositories::formula_repository;
use crate::repositories::payment_repository::{self, NewPayment};
use crate::repositories::reservation_repository;
use crate::repositories::subscription_repository::{self, NewSubscription};
use crate::services::notification_service;
use crate::state::AppState;
use crate::utils::stripe;

/// How the subscription was paid: The only differences are the stripe session and recorded by
struct PaidWith {
    payment_type: PaymentType,
    stripe_session_id: Option<String>,
    recorded_by: Option<Uuid>,
}

/// The formula, if it exists and is still on sale.
async fn find_formula_on_sale(state: &AppState, formula_id: Uuid) -> Result<Formula, AppError> {
    match formula_repository::find_by_id(&state.db, formula_id).await? {
        Some(formula) if formula.active => Ok(formula),
        Some(_) => Err(AppError::NotFound(
            "Cette formule n'est plus disponible".into(),
        )),
        None => Err(AppError::NotFound("Formule introuvable".into())),
    }
}

/// Creates the subscription and its succeeded payment in one transaction.
async fn create_paid_subscription(
    state: &AppState,
    user_id: Uuid,
    formula: &Formula,
    paid_with: PaidWith,
) -> Result<Subscription, AppError> {
    let today = reservation_repository::now_in_belgium(&state.db)
        .await?
        .date();

    let current = subscription_repository::find_active_by_user_and_activity(
        &state.db,
        user_id,
        formula.activity_id,
    )
    .await?;

    let (status, start_date) = match current {
        None => (SubscriptionStatus::Active, Some(today)),
        Some(_) => (SubscriptionStatus::PendingActivation, None),
    };

    let mut tx = state.db.begin().await?;

    let subscription = subscription_repository::create_subscription(
        &mut *tx,
        NewSubscription {
            id: Uuid::now_v7(),
            user_id,
            formula_id: formula.id,
            status,
            start_date,
        },
    )
    .await
    .map_err(to_app_error)?
    .ok_or_else(|| AppError::NotFound("Cette formule n'est plus disponible".into()))?;

    payment_repository::create_payment(
        &mut *tx,
        NewPayment {
            id: Uuid::now_v7(),
            user_id,
            subscription_id: Some(subscription.id),
            reservation_id: None,
            amount_cents: subscription.price_paid_cents,
            payment_type: paid_with.payment_type,
            status: PaymentStatus::Succeeded,
            stripe_session_id: paid_with.stripe_session_id,
            recorded_by: paid_with.recorded_by,
            paid_at: Some(Utc::now()),
        },
    )
    .await?;

    tx.commit().await?;

    Ok(subscription)
}

pub async fn sell_cash(
    state: &AppState,
    staff_id: Uuid,
    user_id: Uuid,
    formula_id: Uuid,
) -> Result<Subscription, AppError> {
    let formula = find_formula_on_sale(state, formula_id).await?;

    create_paid_subscription(
        state,
        user_id,
        &formula,
        PaidWith {
            payment_type: PaymentType::Cash,
            stripe_session_id: None,
            recorded_by: Some(staff_id),
        },
    )
    .await
}

fn to_app_error(error: sqlx::Error) -> AppError {
    if let sqlx::Error::Database(db_error) = &error {
        if db_error.is_unique_violation() {
            return AppError::Conflict(
                "Ce client a déjà un abonnement en attente pour cette activité".into(),
            );
        }
        if db_error.is_foreign_key_violation() {
            return AppError::NotFound("Client introuvable".into());
        }
    }
    AppError::from(error)
}

pub async fn extend(state: &AppState, id: Uuid, days: i32) -> Result<Subscription, AppError> {
    let subscription = match subscription_repository::find_by_id(&state.db, id).await? {
        Some(subscription) if subscription.can_be_extended() => subscription,
        Some(_) => {
            return Err(AppError::Conflict(
                "Seul un abonnement encore actif peut être prolongé.".into(),
            ))
        }
        None => return Err(AppError::NotFound("Abonnement introuvable".into())),
    };

    let updated = subscription_repository::extend_subscription(&state.db, subscription.id, days)
        .await?
        .ok_or_else(|| {
            AppError::Conflict("Seul un abonnement encore actif peut être prolongé.".into())
        })?;

    match subscription_repository::find_details_by_id(&state.db, updated.id).await {
        Ok(Some(details)) => {
            notification_service::notify_subscription_extended(state, &details, days).await;
        }
        Ok(None) => tracing::warn!("Abonnement {} introuvable après prolongation", updated.id),
        Err(err) => tracing::error!("Erreur lecture abonnement {} pour notification: {err}", updated.id),
    }

    Ok(updated)
}

/// Method who used the repository method consume_session
/// if it's ok return ok and the subscription_id
/// if not then we use activate_pending_for_session to find a subscription to activate
/// if there is one we redo consume_session if not we send none
pub async fn consume_session(state: &AppState, user_id: Uuid, session_id: Uuid) -> Result<Option<Uuid>, AppError> {
    if let Some(subscription_id) = subscription_repository::consume_session(&state.db, user_id, session_id).await? {
        return Ok(Some(subscription_id));
    }

    let today = reservation_repository::now_in_belgium(&state.db).await?.date();
    if !subscription_repository::activate_pending_for_session(&state.db, user_id, session_id, today).await? {
        return Ok(None);
    }

    Ok(subscription_repository::consume_session(&state.db, user_id, session_id).await?)
}

pub async fn start_checkout(
    state: &AppState,
    user_id: Uuid,
    formula_id: Uuid,
) -> Result<String, AppError> {
    let secret_key = state
        .config
        .stripe_secret_key
        .as_deref()
        .ok_or_else(|| AppError::Internal(anyhow::anyhow!("STRIPE_SECRET_KEY is not set")))?;

    let formula = find_formula_on_sale(state, formula_id).await?;

    if subscription_repository::has_pending_by_user_and_activity(&state.db, user_id, formula.activity_id).await? {
        return Err(AppError::Conflict(
            "Vous avez déjà un abonnement en attente pour cette activité".into(),
        ));
    }

    let session = stripe::create_checkout_session(
        secret_key,
        formula.price_cents,
        &formula.description,
        &format!("{}/payment/success", state.config.frontend_url),
        &format!("{}/payment/cancel", state.config.frontend_url),
        &[
            ("user_id", user_id.to_string()),
            ("formula_id", formula_id.to_string()),
        ],
    )
    .await?;

    Ok(session.url)
}

/// Online purchase, step 2: the webhook confirmed the payment, the subscription is created.
pub async fn complete_subscription_checkout(
    state: &AppState,
    stripe_session_id: String,
    user_id: Uuid,
    formula_id: Uuid,
) -> Result<(), AppError> {
    let formula = find_formula_on_sale(state, formula_id).await?;

    let subscription = create_paid_subscription(
        state,
        user_id,
        &formula,
        PaidWith {
            payment_type: PaymentType::Online,
            stripe_session_id: Some(stripe_session_id),
            recorded_by: None,
        },
    )
    .await?;

    match subscription_repository::find_details_by_id(&state.db, subscription.id).await {
        Ok(Some(details)) => {
            notification_service::notify_subscription_purchased(state, &details).await;
        }
        Ok(None) => tracing::warn!("Abonnement {} introuvable après paiement Stripe", subscription.id),
        Err(err) => tracing::error!("Erreur lecture abonnement {} pour notification: {err}", subscription.id),
    }

    Ok(())
}

