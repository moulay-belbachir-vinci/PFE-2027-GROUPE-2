mod db;
mod controllers;
mod state;
mod models;
mod repositories;

use controllers::{health, horaire};
use crate::state::AppState;

use axum::{Router};
use tower_http::cors::CorsLayer;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt::init();

    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8080);

    let db = db::connect().await?;

    // Ajoutez vos routes ou routers ici
    let api = Router::new()
        .merge(health::router())
        .route("/horaires", axum::routing::get(horaire::get_all));;

    let app = Router::new()
        .nest("/api", api)
        .with_state(AppState { db })
        .layer(CorsLayer::permissive()); // dev uniquement

    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port)).await?;
    tracing::info!("API sur http://localhost:{port}/api");
    axum::serve(listener, app).await?;
    Ok(())
}