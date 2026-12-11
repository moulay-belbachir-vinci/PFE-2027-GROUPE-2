use axum::{extract::State, http::StatusCode, Json, Router};
use axum::extract::Query;
use axum::routing::{get, post};
use crate::{
    models::session::Session,
    state::AppState,
};
use crate::dtos::activity_request::ActivityRequest;
use crate::dtos::planning_query::PlanningQuery;
use crate::dtos::session_request::SessionRequest;
use crate::errors::AppError;
use crate::extractors::auth_user::AuthUser;
use crate::extractors::json::AppJson;
use crate::models::role::Role;
use crate::services::session_service::get_by_activity_id_session;
use crate::services::session_service;


pub fn router() -> Router<AppState> {
    Router::new()
        .route("/planning", get(get_sessions))
        .route("/planning", post(create))
        .route("/planning/id_activity", get(get_by_activity_id_sessions))
}

/// GET /planning?from=AAAA-MM-JJ&to=AAAA-MM-JJ (facultatifs) : par défaut d'aujourd'hui à J+14.
pub async fn get_sessions(State(state): State<AppState>, Query(query): Query<PlanningQuery>) -> Result<Json<Vec<Session>>, AppError>{
    let sessions = session_service::get_planning(&state, query).await?;

    Ok(Json(sessions))
}
pub async fn get_by_activity_id_sessions(State(state): State<AppState>, Query(request): Query<ActivityRequest>,) -> Result<Json<Vec<Session>>, AppError>{
    let sessions = get_by_activity_id_session(&state,request).await?;

    Ok(Json(sessions))

}
pub async fn create(State(state): State<AppState>,auth: AuthUser, AppJson(request): AppJson<SessionRequest>,) -> Result<StatusCode, AppError>{
    auth.require_min_role(Role::Admin)?;
    session_service::create(&state, request).await?;

    Ok(StatusCode::CREATED)
}