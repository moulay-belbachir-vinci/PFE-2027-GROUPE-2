use axum::{body::Bytes, extract::State, http::HeaderMap, routing::post, Router};

use crate::errors::AppError;
use crate::services::subscription_service;
use crate::state::AppState;
use crate::utils::stripe;

pub fn router() -> Router<AppState> {
    Router::new().route("/webhooks/stripe", post(stripe_webhook))
}

async fn stripe_webhook(
    State(state): State<AppState>,
    headers: HeaderMap,
    body: Bytes,
) -> Result<(), AppError> {
    let secret = state
        .config
        .stripe_webhook_secret
        .as_deref()
        .ok_or_else(|| AppError::Internal(anyhow::anyhow!("STRIPE_WEBHOOK_SECRET is not set")))?;

    let signature = headers
        .get("Stripe-Signature")
        .and_then(|value| value.to_str().ok())
        .ok_or_else(|| AppError::BadRequest("Signature Stripe manquante".into()))?;

    if !stripe::verify_webhook_signature(&body, signature, secret) {
        return Err(AppError::BadRequest("Signature Stripe invalide".into()));
    }

    let event: stripe::WebhookEvent = serde_json::from_slice(&body)
        .map_err(|_| AppError::BadRequest("Événement Stripe illisible".into()))?;

    subscription_service::complete_checkout(&state, event).await
}