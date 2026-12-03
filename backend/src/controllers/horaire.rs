use axum::{
    extract::State,
    http::StatusCode,
    Json,
};

use crate::{
    repositories::horaire_repository,
    state::AppState,
};

pub async fn get_all(
    State(state): State<AppState>,
) -> Result<Json<Vec<crate::models::horaire::Horaire>>, StatusCode> {

    let horaires = horaire_repository::get_all(&state.db)
        .await
        .map_err(|error| {
            tracing::error!("Erreur lors de la récupération des horaires : {error}");
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(horaires))
}