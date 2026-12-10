use uuid::Uuid;

use crate::errors::AppError;
use crate::repositories::payment_repository;
use crate::services::{payment_service, subscription_service};
use crate::state::AppState;
use crate::utils::stripe;

/// the webhook reads a Stripe event and sends it to the right service
/// Stripe may send the same event several times: a session already recorded is ignored.
pub async fn handle_webhook_event(
    state: &AppState,
    event: stripe::WebhookEvent,
) -> Result<(), AppError> {
    if event.event_type != "checkout.session.completed" {
        return Ok(());
    }
    let session = event.data.object;

    if payment_repository::exists_by_stripe_session_id(&state.db, &session.id).await? {
        return Ok(());
    }

    let user_id = metadata_uuid(&session, "user_id")?;

    if session.metadata.contains_key("session_id") {
        let session_id = metadata_uuid(&session, "session_id")?;
        let amount_cents = amount_paid(&session)?;
        return payment_service::complete_session_checkout(state, session.id, user_id, session_id, amount_cents).await;
    }

    if session.metadata.contains_key("reservation_id") {
        let reservation_id = metadata_uuid(&session, "reservation_id")?;
        let amount_cents = amount_paid(&session)?;
        payment_service::complete_single_session_checkout(
            state,
            session.id,
            user_id,
            reservation_id,
            amount_cents,
        )
        .await
    } else {
        let formula_id = metadata_uuid(&session, "formula_id")?;
        subscription_service::complete_subscription_checkout(state, session.id, user_id, formula_id)
            .await
    }
}

/// Reads a UUID that we put in the session metadata when creating it.
fn metadata_uuid(session: &stripe::CompletedCheckoutSession, key: &str) -> Result<Uuid, AppError> {
    session
        .metadata
        .get(key)
        .and_then(|value| Uuid::parse_str(value).ok())
        .ok_or_else(|| AppError::BadRequest(format!("Métadonnée Stripe manquante : {key}")))
}

/// The amount Stripe actually charged, in cents.
fn amount_paid(session: &stripe::CompletedCheckoutSession) -> Result<i32, AppError> {
    session
        .amount_total
        .and_then(|amount| i32::try_from(amount).ok())
        .ok_or_else(|| AppError::BadRequest("Montant Stripe manquant".into()))
}