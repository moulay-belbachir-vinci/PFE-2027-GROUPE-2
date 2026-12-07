use chrono::Utc;
use uuid::Uuid;

use crate::errors::AppError;
use crate::models::payment::{PaymentStatus, PaymentType};
use crate::models::subscription::{Subscription, SubscriptionStatus};
use crate::repositories::formula_repository;
use crate::repositories::payment_repository::{self, NewPayment};
use crate::repositories::reservation_repository;
use crate::repositories::subscription_repository::{self, NewSubscription};
use crate::state::AppState;

pub async fn sell_cash(
    state: &AppState,
    staff_id: Uuid,
    user_id: Uuid,
    formula_id: Uuid,
) -> Result<Subscription, AppError> {
    let formula = match formula_repository::find_by_id(&state.db, formula_id).await? {
        Some(formula) if formula.active => formula,
        Some(_) => {
            return Err(AppError::NotFound(
                "Cette formule n'est plus disponible".into(),
            ))
        }
        None => return Err(AppError::NotFound("Formule introuvable".into())),
    };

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
            formula_id,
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
            payment_type: PaymentType::Cash,
            status: PaymentStatus::Succeeded,
            stripe_session_id: None,
            recorded_by: Some(staff_id),
            paid_at: Some(Utc::now()),
        },
    )
    .await?;

    tx.commit().await?;

    Ok(subscription)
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
        None => return Err(AppError::NotFound("Abonnement introuvable".into()))
    };

    subscription_repository::extend_subscription(&state.db, subscription.id, days)
        .await?
        .ok_or_else(|| AppError::Conflict("Seul un abonnement encore actif peut être prolongé.".into()))
}
