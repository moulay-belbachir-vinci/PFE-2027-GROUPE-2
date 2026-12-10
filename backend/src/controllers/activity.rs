use axum::{extract::State, http::StatusCode, Json, Router};
use axum::routing::{get, post};
use crate::{
    models::activity_schedule::ActivitySchedule,
    repositories::schedule_repository,
    state::AppState,
};
use crate::errors::AppError;
use crate::services::activity_service;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/activity/schedules", get(get_activities_with_schedules))
}


pub async fn get_activities_with_schedules(
    State(state): State<AppState>,
) -> Result<Json<Vec<ActivitySchedule>>, AppError> {

    let activities = activity_service::get_activities_with_schedules(&state.db)
        .await?;

    Ok(Json(activities))
}