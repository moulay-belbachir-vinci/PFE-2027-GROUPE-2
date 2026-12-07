use axum::{extract::State, http::StatusCode, routing::post, Json, Router};

use crate::dtos::subscription_dto::DeskSaleRequest;
use crate::errors::AppError;
use crate::extractors::{auth_user::AuthUser, json::AppJson};
use crate::models::role::Role;
use crate::models::subscription::Subscription;
use crate::services::subscription_service;
use crate::state::AppState;

pub fn router() -> Router<AppState> {
    Router::new().route("/subscriptions/desk", post(sell_at_desk))
}

async fn sell_at_desk(
    State(state): State<AppState>,
    auth: AuthUser,
    AppJson(payload): AppJson<DeskSaleRequest>,
) -> Result<(StatusCode, Json<Subscription>), AppError> {
    auth.require_min_role(Role::Student)?;

    let subscription = subscription_service::sell_cash(
        &state, auth.id, payload.user_id, payload.formula_id,
    ).await?;

    Ok((StatusCode::CREATED, Json(subscription)))
}