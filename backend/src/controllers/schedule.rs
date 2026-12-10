use axum::extract::State;
use axum::{Json, Router};
use axum::http::StatusCode;
use axum::routing::{delete, patch, post};
use crate::dtos::schedule_request::ScheduleRequest;
use crate::dtos::schedule_update_request::ScheduleUpdateRequest;
use crate::errors::AppError;
use crate::extractors::auth_user::AuthUser;
use crate::extractors::json::AppJson;
use crate::models::role::Role::Admin;
use crate::services::schedule_service::{add_schedules, disable_schedule, update_schedule as update_schedule_service};
use crate::state::AppState;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/schedule/create", post(create_schedule))
        .route("/schedule/disable", patch(remove_schedule))
        .route("/schedule/update", patch(update_schedule))
}


pub async fn create_schedule(State(state): State<AppState>,auth: AuthUser, AppJson(request): AppJson<ScheduleRequest>,) -> Result<StatusCode, AppError>{
    auth.require_min_role(Admin)?;
    add_schedules(&state,request).await?;
    Ok(StatusCode::CREATED)
}

pub async fn remove_schedule(State(state): State<AppState>,auth: AuthUser, AppJson(request): AppJson<ScheduleRequest>,) -> Result<StatusCode, AppError>{
    auth.require_min_role(Admin)?;
    disable_schedule(&state,request).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn update_schedule(State(state): State<AppState>,auth: AuthUser, AppJson(request): AppJson<ScheduleUpdateRequest>,) -> Result<StatusCode, AppError>{
    println!("UPDATE SCHEDULE ROUTE ATTEINTE");
    auth.require_min_role(Admin)?;
    println!("2. AUTH OK");
    update_schedule_service(&state,request).await?;
    println!("3. UPDATE OK");
    Ok(StatusCode::NO_CONTENT)
}