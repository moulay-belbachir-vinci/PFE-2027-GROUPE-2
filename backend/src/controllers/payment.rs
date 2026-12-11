use axum::{extract::State, http::StatusCode, routing::post, Json, Router};
use serde_json::{json, Value};
use uuid::Uuid;

use crate::errors::AppError;
use crate::extractors::{auth_user::AuthUser, json::AppPath};
use crate::models::payment::Payment;
use crate::models::role::Role;
use crate::services::payment_service;
use crate::state::AppState;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/reservations/:id/cash-payment", post(pay_cash))
        .route("/reservations/:id/checkout", post(checkout))
        .route("/sessions/:id/checkout", post(session_checkout))
}

async fn pay_cash(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(reservation_id): AppPath<Uuid>,
) -> Result<(StatusCode, Json<Payment>), AppError> {
    auth.require_min_role(Role::Student)?;
    let payment = payment_service::pay_single_session_cash(&state, auth.id, reservation_id).await?;
    Ok((StatusCode::CREATED, Json(payment)))
}

async fn checkout(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(reservation_id): AppPath<Uuid>,
) -> Result<Json<Value>, AppError> {
    let url = payment_service::start_single_session_checkout(&state, auth.id, reservation_id).await?;
    Ok(Json(json!({ "url": url })))
}

/// Online: the logged-in client pays a single session; the reservation is created by the webhook after the payment.
async fn session_checkout(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(session_id): AppPath<Uuid>,
) -> Result<Json<Value>, AppError> {
    let url = payment_service::start_session_checkout(&state, auth.id, session_id).await?;
    Ok(Json(json!({ "url": url })))
}