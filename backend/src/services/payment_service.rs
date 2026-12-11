use chrono::Utc;
use sqlx::PgConnection;
use uuid::Uuid;

use crate::errors::AppError;
use crate::models::payment::{Payment, PaymentStatus, PaymentType};
use crate::models::reservation::STATUS_CONFIRMED;
use crate::repositories::payment_repository::{self, NewPayment, SingleSessionToPay};
use crate::repositories::reservation_repository;
use crate::services::notification_service;
use crate::state::AppState;
use crate::utils::stripe;

/// This method will check if a reservation for a single session can be made for an activity
/// The rule is shared by the desk and online (stripe) payment method. So we write a method for it
async fn check_payable(
    conn: &mut PgConnection,
    reservation_id: Uuid,
) -> Result<(SingleSessionToPay, i32), AppError> {
    let reservation = payment_repository::find_single_session_to_pay(&mut *conn, reservation_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Réservation introuvable".into()))?;

    if reservation.status != STATUS_CONFIRMED {
        return Err(AppError::Conflict("Cette réservation est annulée".into()));
    }
    if reservation.with_subscription {
        return Err(AppError::Conflict(
            "Cette séance est déjà couverte par un abonnement".into(),
        ));
    }
    let price_cents = reservation
        .price_cents
        .ok_or_else(|| AppError::Conflict("Cette activité n'a pas de prix à la séance".into()))?;
    if payment_repository::is_reservation_paid(&mut *conn, reservation_id).await? {
        return Err(AppError::Conflict("Cette séance est déjà payée".into()));
    }

    Ok((reservation, price_cents))
}

/// Desk: the staff cashes a single session in cash.
pub async fn pay_single_session_cash(
    state: &AppState,
    staff_id: Uuid,
    reservation_id: Uuid,
) -> Result<Payment, AppError> {
    let mut tx = state.db.begin().await?;
    let (reservation, price_cents) = check_payable(&mut *tx, reservation_id).await?;

    let payment = payment_repository::create_payment(
        &mut *tx,
        NewPayment {
            id: Uuid::now_v7(),
            user_id: reservation.user_id,
            subscription_id: None,
            reservation_id: Some(reservation_id),
            amount_cents: price_cents,
            payment_type: PaymentType::Cash,
            status: PaymentStatus::Succeeded,
            stripe_session_id: None,
            recorded_by: Some(staff_id),
            paid_at: Some(Utc::now()),
        },
    )
    .await?;

    tx.commit().await?;
    Ok(payment)
}

/// This is the first step, when the client opens the stripe session page
/// To buy a single session for a specific activity
pub async fn start_single_session_checkout(
    state: &AppState,
    user_id: Uuid,
    reservation_id: Uuid,
) -> Result<String, AppError> {
    let secret_key = state
        .config
        .stripe_secret_key
        .as_deref()
        .ok_or_else(|| AppError::Internal(anyhow::anyhow!("STRIPE_SECRET_KEY is not set")))?;

    let mut conn = state.db.acquire().await?;
    let (reservation, price_cents) = check_payable(&mut *conn, reservation_id).await?;

    if reservation.user_id != user_id {
        return Err(AppError::Forbidden);
    }

    let session = stripe::create_checkout_session(
        secret_key,
        price_cents,
        "Séance à l'unité",
        &format!("{}/payment/success", state.config.frontend_url),
        &format!("{}/payment/cancel", state.config.frontend_url),
        &[
            ("user_id", user_id.to_string()),
            ("reservation_id", reservation_id.to_string()),
        ],
    )
    .await?;

    Ok(session.url)
}

async fn save_online_session_payment(
    state: &AppState,
    stripe_session_id: String,
    user_id: Uuid,
    reservation_id: Uuid,
    amount_cents: i32,
) -> Result<(), AppError> {
    let mut conn = state.db.acquire().await?;

    payment_repository::create_payment(
        &mut *conn,
        NewPayment {
            id: Uuid::now_v7(),
            user_id,
            subscription_id: None,
            reservation_id: Some(reservation_id),
            amount_cents,
            payment_type: PaymentType::Online,
            status: PaymentStatus::Succeeded,
            stripe_session_id: Some(stripe_session_id),
            recorded_by: None,
            paid_at: Some(Utc::now()),
        },
    )
    .await?;
    Ok(())
}

async fn notify_online_reservation_paid(state: &AppState, reservation_id: Uuid) {
    match reservation_repository::find_by_id(&state.db, reservation_id).await {
        Ok(Some(reservation)) => {
            notification_service::notify_reservation_created(state, &reservation, false).await;
        }
        Ok(None) => {
            tracing::warn!("Réservation {reservation_id} introuvable après paiement Stripe");
        }
        Err(err) => {
            tracing::error!("Erreur lecture réservation {reservation_id} pour notification: {err}");
        }
    }
}

/// The second step, called by the webhook once stripe confirm the payment
pub async fn complete_single_session_checkout(
    state: &AppState,
    stripe_session_id: String,
    user_id: Uuid,
    reservation_id: Uuid,
    amount_cents: i32,
) -> Result<(), AppError> {
    save_online_session_payment(state, stripe_session_id, user_id, reservation_id, amount_cents).await?;
    notify_online_reservation_paid(state, reservation_id).await;
    Ok(())
}

/// Online single session, step 1: checks the session can be booked, then opens the Stripe page.
/// Nothing is created yet: the reservation is created by the webhook once the payment is confirmed.
pub async fn start_session_checkout(state: &AppState, user_id: Uuid, session_id: Uuid) -> Result<String, AppError> {
    let secret_key = state
        .config
        .stripe_secret_key
        .as_deref()
        .ok_or_else(|| AppError::Internal(anyhow::anyhow!("STRIPE_SECRET_KEY is not set")))?;

    // same rules as the reservation layer (book): planned, not started, not full, not already booked
    let session = reservation_repository::find_session(&state.db, session_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Séance introuvable".into()))?;
    if session.status != "PLANNED" {
        return Err(AppError::BadRequest("Cette séance n'est pas disponible".into()));
    }
    if session.start_datetime <= reservation_repository::now_in_belgium(&state.db).await? {
        return Err(AppError::BadRequest("Cette séance a déjà commencé".into()));
    }
    if session.is_full() {
        return Err(AppError::BadRequest("Cette séance est complète".into()));
    }
    if reservation_repository::exists_confirmed(&state.db, user_id, session_id).await? {
        return Err(AppError::BadRequest("Une réservation existe déjà pour cette séance".into()));
    }
    let price_cents = payment_repository::find_single_session_price(&state.db, session_id)
        .await?
        .ok_or_else(|| AppError::Conflict("Cette activité n'a pas de prix à la séance".into()))?;

    let checkout = stripe::create_checkout_session(
        secret_key,
        price_cents,
        "Séance à l'unité",
        &format!("{}/payment/success", state.config.frontend_url),
        &format!("{}/payment/cancel", state.config.frontend_url),
        &[("user_id", user_id.to_string()), ("session_id", session_id.to_string())],
    )
        .await?;

    Ok(checkout.url)
}

/// Online single session, step 2 (webhook): the payment is confirmed, the reservation and the payment are created.
/// The money has been taken: if the session filled up meanwhile, the client is still booked (rare, the admin handles it).
pub async fn complete_session_checkout(
    state: &AppState,
    stripe_session_id: String,
    user_id: Uuid,
    session_id: Uuid,
    amount_cents: i32,
) -> Result<(), AppError> {
    let reservation_id = reservation_repository::create(&state.db, user_id, session_id, false, None).await?;
    save_online_session_payment(state, stripe_session_id, user_id, reservation_id, amount_cents).await?;
    notify_online_reservation_paid(state, reservation_id).await;
    Ok(())
}