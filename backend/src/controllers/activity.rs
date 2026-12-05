use axum::{extract::State, http::StatusCode, Json, Router};
use axum::routing::{get, post};
use crate::{
    models::activity_schedule::ActivitySchedule,
    repositories::schedule_repository,
    state::AppState,
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/activity/schedules", get(get_activities_with_schedules))
}


pub async fn get_activities_with_schedules(
    State(state): State<AppState>,
) -> Result<Json<Vec<ActivitySchedule>>, StatusCode> {

    let horaires = schedule_repository::get_all(&state.db)
        .await
        .map_err(|error| {
            tracing::error!("Erreur lors de la récupération des horaires : {error}");
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    let mut activities: Vec<ActivitySchedule> = Vec::new();

    for horaire in horaires {
        let activity_id = horaire.activity_id;
        let activity_name = horaire.activity_name.clone();

        if let Some(activity) = activities
            .iter_mut()
            .find(|a| a.activity_id == activity_id)
        {
            activity.schedules.push(horaire);
        } else {
            activities.push(ActivitySchedule {
                activity_id,
                activity_name,
                schedules: vec![horaire],
            });
        }
    }

    Ok(Json(activities))
}