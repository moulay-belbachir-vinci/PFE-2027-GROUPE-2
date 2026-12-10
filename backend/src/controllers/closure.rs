use axum::{Json, Router};
use axum::extract::State;
use axum::http::StatusCode;
use axum::routing::{get, patch, post};
use crate::dtos::closure_request::ClosureRequest;
use crate::dtos::closure_update_or_delete_request::ClosureUpdateOrDeleteRequest;
use crate::dtos::schedule_request::ScheduleRequest;
use crate::dtos::schedule_update_request::ScheduleUpdateRequest;
use crate::errors::AppError;
use crate::extractors::auth_user::AuthUser;
use crate::extractors::json::AppJson;
use crate::models::closure::Closure;
use crate::models::role::Role::Admin;
use crate::models::session::Session;
use crate::services::closure_service::{add_closure, disable_closure, get_all_closures, update_closure as update_closure_service};
use crate::services::schedule_service::disable_schedule;
use crate::services::session_service;
use crate::state::AppState;

pub fn router() -> Router<AppState>{
    Router::new()
        .route("/closure", get(get_closures))
        .route("/closure/create", post(create_closure))
        .route("/closure/disable", patch(remove_closure))
        .route("/closure/update", patch(update_closure))
}

pub async fn get_closures(State(state): State<AppState>) -> Result<Json<Vec<Closure>>, AppError>{
    let closures = get_all_closures(&state).await?;

    Ok(Json(closures))
}
pub async fn create_closure(State(state): State<AppState>, auth: AuthUser, AppJson(request): AppJson<ClosureRequest> ) -> Result<StatusCode,AppError>{
    auth.require_min_role(Admin)?;
    add_closure(&state, request).await?;
    Ok(StatusCode::CREATED)
}

pub async fn remove_closure(State(state): State<AppState>,auth: AuthUser, AppJson(request): AppJson<ClosureUpdateOrDeleteRequest>,) -> Result<StatusCode, AppError>{
    auth.require_min_role(Admin)?;
    disable_closure(&state,request).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn update_closure(State(state): State<AppState>,auth: AuthUser, AppJson(request): AppJson<ClosureUpdateOrDeleteRequest>,) -> Result<StatusCode, AppError>{
    auth.require_min_role(Admin)?;
    update_closure_service(&state, request).await?;
    Ok(StatusCode::NO_CONTENT)
}