use axum::{extract::State, routing::{get, post}, extract::Path, http::StatusCode, Json, Router};
use serde_json::{json, Value};
use uuid::Uuid;

use crate::state::AppState;
use crate::dtos::user_response::UserResponse;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/users", get(get_users))
        .route("/users/:id", get(get_user))
}

async fn get_users(
    State(state): State<AppState>,
) -> Result<Json<Vec<UserResponse>>, StatusCode> {
    let users = sqlx::query_as!(
        UserResponse,
        r#"
        SELECT id, first_name, last_name, email, birth_date, role
        FROM users
        ORDER BY created_at
        "#
    )
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("failed to fetch users: {e}");
            StatusCode::INTERNAL_SERVER_ERROR
        })?;

    Ok(Json(users))
}

async fn get_user(
    State(state): State<AppState>,
    Path(id): Path<Uuid>
) -> Result<Json<UserResponse>, StatusCode> {
    let user = sqlx::query_as!(
        UserResponse,
        r#"
        SELECT id, first_name, last_name, email, birth_date, role
        FROM users
        WHERE id = $1
        "#,
        id
    )
        .fetch_optional(&state.db)
        .await
        .map_err(|e| {
            tracing::error!("failed to fetch user {id}: {e}");
            StatusCode::INTERNAL_SERVER_ERROR
        })?
        .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(user))
}
