use axum::{Json, Router};
use axum::extract::State;
use axum::http::StatusCode;
use axum::routing::{get, post};
use crate::dtos::closure_request::ClosureRequest;
use crate::errors::AppError;
use crate::extractors::auth_user::AuthUser;
use crate::models::closure::Closure;
use crate::models::role::Role::Admin;
use crate::models::session::Session;
use crate::services::closure_service::{add_closure, get_all_closures};
use crate::services::session_service;
use crate::state::AppState;

pub fn router() -> Router<AppState>{
    Router::new()
        .route("/closure", get(get_closures))
        .route("/closure/create", post(create_closure))
}

pub async fn get_closures(State(state): State<AppState>) -> Result<Json<Vec<Closure>>, AppError>{
    let closures = get_all_closures(&state).await?;

    Ok(Json(closures))
}
pub async fn create_closure(State(state): State<AppState>, auth: AuthUser, Json(request): Json<ClosureRequest> ) -> Result<StatusCode,AppError>{
    auth.require_min_role(Admin)?;
    add_closure(&state, request).await?;
    Ok(StatusCode::CREATED)
}