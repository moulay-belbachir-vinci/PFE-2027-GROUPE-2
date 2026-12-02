use axum::{extract::State, routing::{get, post}, http::StatusCode, Json, Router};
use serde_json::{json, Value};

use crate::state::AppState;
use crate::dtos::login_request::LoginRequest;
use crate::dtos::login_response::LoginResponse;

use crate::utils::{jwt::create_token, password::verify_password};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/auth/login", post(login))
        .route("/auth/register", post(register))
}

async fn login(
    State(state): State<AppState>,
    Json(payload): Json<LoginRequest>, // Json en DERNIER; il lit le body
) -> Result<Json<LoginResponse>, StatusCode> {
    let email = payload.email.trim().to_lowercase();

    let user = sqlx::query!(
        "SELECT id, password_hash, role FROM users WHERE email = $1",
        email
    )
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        tracing::error!("failed to fetch user for login: {e}");
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::UNAUTHORIZED)?;

    if !verify_password(&payload.password, &user.password_hash) {
        return Err(StatusCode::UNAUTHORIZED);
    }

    let token = create_token(user.id, &user.role, &state.config).map_err(|e| {
        tracing::error!("failed to create token: {e}");
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(LoginResponse { token }))
}

async fn register(State(state): State<AppState>) -> Json<Value> {
    Json(json!({"": ""}))
}
