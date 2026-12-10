use axum::{extract::State, routing::get, Json, Router};
use axum::http::StatusCode;
use axum::routing::{patch, post, put};
use uuid::Uuid;

use crate::errors::AppError;
use crate::extractors::auth_user::AuthUser;
use crate::extractors::json::{AppJson, AppPath};
use crate::models::formula::Formula;
use crate::models::role::Role;
use crate::repositories::formula_repository;
use crate::repositories::formula_repository::{FormulaUpdate, NewFormula, SingleSessionPrice};
use crate::state::AppState;
use crate::dtos::formula_dto::{CreateFormulaRequest, FormulaDetails, SingleSessionPriceRequest};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/activities/:activity_id/formulas", get(list_by_activity))
        .route("/formulas", post(create))
        .route("/formulas/:id", put(update).delete(deactivate))
        .route("/single-session-prices", get(list_single_session_prices))
        .route("/activities/:id/single-session-price", patch(update_single_session_price))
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

async fn create(
    State(state): State<AppState>,
    auth: AuthUser,
    AppJson(payload): AppJson<CreateFormulaRequest>,
) -> Result<(StatusCode, Json<Formula>), AppError> {
    auth.require_min_role(Role::Admin)?;
    if let Some(message) = payload.details.validation_error() {
        return Err(AppError::Validation(message.into()));
    }
    let d = payload.details;
    let formula = formula_repository::create_formula(
        &state.db,
        NewFormula { activity_id: payload.activity_id, description: d.description, session_count: d.session_count, price_cents: d.price_cents, validity: d.validity },
    )
        .await
        .map_err(|e| match &e {
            sqlx::Error::Database(db) if db.is_foreign_key_violation() => AppError::NotFound("Activité introuvable".into()),
            _ => AppError::from(e),
        })?;
    Ok((StatusCode::CREATED, Json(formula)))
}

async fn update(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>,
    AppJson(payload): AppJson<FormulaDetails>,
) -> Result<Json<Formula>, AppError> {
    auth.require_min_role(Role::Admin)?;
    if let Some(message) = payload.validation_error() {
        return Err(AppError::Validation(message.into()));
    }
    formula_repository::update_formula(
        &state.db,
        id,
        FormulaUpdate { description: payload.description, session_count: payload.session_count, price_cents: payload.price_cents, validity: payload.validity },
    )
        .await?
        .map(Json)
        .ok_or_else(|| AppError::NotFound("Formule introuvable".into()))
}

async fn deactivate(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>,
) -> Result<StatusCode, AppError> {
    auth.require_min_role(Role::Admin)?;
    if formula_repository::deactivate_formula(&state.db, id).await? {
        Ok(StatusCode::NO_CONTENT)
    } else {
        Err(AppError::NotFound("Formule introuvable".into()))
    }
}

async fn list_single_session_prices(State(state): State<AppState>) -> Result<Json<Vec<SingleSessionPrice>>, AppError> {
    Ok(Json(formula_repository::find_single_session_prices(&state.db).await?))
}

async fn update_single_session_price(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(activity_id): AppPath<Uuid>,
    AppJson(payload): AppJson<SingleSessionPriceRequest>,
) -> Result<StatusCode, AppError> {
    auth.require_min_role(Role::Admin)?;
    if payload.price_cents <= 0 {
        return Err(AppError::Validation("Le prix doit être positif".into()));
    }
    if formula_repository::update_single_session_price(&state.db, activity_id, payload.price_cents).await? {
        Ok(StatusCode::NO_CONTENT)
    } else {
        Err(AppError::NotFound("Activité introuvable".into()))
    }
}