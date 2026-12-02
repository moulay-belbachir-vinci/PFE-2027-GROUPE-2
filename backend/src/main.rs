mod db;
mod controllers;
mod state;
mod seed;
mod utils;
mod dtos;

use controllers::health;
use controllers::users;

use crate::state::AppState;
use seed::create_admin_if_missing;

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
    create_admin_if_missing(&db).await?;

    // Ajoutez vos routes ou routers ici
    let api = Router::new()
        .merge(health::router())
        .merge(users::router());

    let app = Router::new()
        .nest("/api", api)
        .with_state(AppState { db })
        .layer(CorsLayer::permissive()); // dev uniquement

    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port)).await?;
    tracing::info!("API sur http://localhost:{port}/api");
    axum::serve(listener, app).await?;
    Ok(())
}