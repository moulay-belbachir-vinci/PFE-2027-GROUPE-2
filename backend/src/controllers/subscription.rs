use axum::{extract::State, http::StatusCode, routing::{get, patch, post}, Json, Router};
use uuid::Uuid;
use crate::dtos::subscription_dto::{DeskSaleRequest, ExtendSubscriptionRequest, PurchaseSubscriptionRequest};
use crate::errors::AppError;
use crate::extractors::{auth_user::AuthUser, json::AppJson};
use crate::extractors::json::AppPath;
use crate::models::role::Role;
use crate::models::subscription::Subscription;
use crate::services::subscription_service;
use crate::state::AppState;
use crate::repositories::subscription_repository;
use serde_json::{json, Value};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/subscriptions/desk", post(sell_at_desk))
        .route("/subscriptions/:id/extend", patch(extend))
        .route("/subscriptions/me", get(get_mine))
        .route("/subscriptions/checkout", post(checkout))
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

async fn extend(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>,
    AppJson(payload): AppJson<ExtendSubscriptionRequest>,
) -> Result<Json<Subscription>, AppError>  {
    auth.require_min_role(Role::Admin)?;

    if !payload.is_valid() {
        return Err(AppError::Validation(
            "Le nombre de jours être compris entre 1 et 365".into(),
        ))
    }

    let subscription = subscription_service::extend(&state, id, payload.days).await?;
    Ok(Json(subscription))
}

async fn get_mine(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<Vec<Subscription>>, AppError> {
    let subscriptions = subscription_repository::find_by_user(&state.db, auth.id).await?;
    Ok(Json(subscriptions))
}

async fn checkout(
    State(state): State<AppState>,
    auth: AuthUser,
    AppJson(payload): AppJson<PurchaseSubscriptionRequest>,
) -> Result<Json<Value>, AppError> {
    let url = subscription_service::start_checkout(
        &state,
        auth.id,
        payload.formula_id,
    ).await?;
    Ok(Json(json!({ "url": url })))
}