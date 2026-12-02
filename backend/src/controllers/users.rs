use axum::{extract::State, routing::get, Json, Router};
use axum::routing::post;
use serde_json::{json, Value};
use crate::state::AppState;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/users", get(get_users))
        .route("/users/{id}", get(get_user))
}

async fn get_users(State(state): State<AppState>) -> Json<Value> {

}

async fn get_user(State(state): State<AppState>) -> Json<Value> {

}
