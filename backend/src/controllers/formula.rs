use axum::{extract::State, routing::get, Json, Router};
use uuid::Uuid;

use crate::errors::AppError;
use crate::extractors::json::AppPath;
use crate::models::formula::Formula;
use crate::repositories::formula_repository;
use crate::state::AppState;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/activities/:activity_id/formulas", get(list_by_activity))
}

async fn list_by_activity(
    State(state): State<AppState>,
    AppPath(activity_id): AppPath<Uuid>,
) -> Result<Json<Vec<Formula>>, AppError> {
    let formulas = formula_repository::find_active_formulas_by_activity_id(
        &state.db, activity_id
    ).await?;
    Ok(Json(formulas))
}