use axum::{extract::State, routing::get, Json, Router};
use axum::routing::post;
use serde_json::{json, Value};
use crate::state::AppState;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/auth/login", post(login))
        .route("/auth/register", post(register))
}

async fn login(State(state): State<AppState>) -> Json<Value> {
    Json(json!({"": ""}))
}

async fn register(State(state): State<AppState>) -> Json<Value> {
    Json(json!({"": ""}))
}
