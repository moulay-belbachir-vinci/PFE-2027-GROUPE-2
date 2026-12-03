mod db;
mod controllers;
mod state;
mod models;
mod repositories;
mod seed;
mod utils;
mod dtos;
mod config;

use controllers::{health, horaire, users, auth};
use crate::state::AppState;
use seed::{create_admin_if_missing, seed_activity_and_planning};

use axum::{Router};
use tower_http::cors::CorsLayer;
use crate::config::Config;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt::init();

    let config = Config::from_env()?;
    let port = config.port;

    let db = db::connect().await?;
    create_admin_if_missing(&db).await?;
    seed_activity_and_planning(&db).await?;

    // Ajoutez vos routes ou routers ici
    let api = Router::new()
        .merge(health::router())
        .merge(users::router())
        .merge(auth::router())
        .route("/horaires", axum::routing::get(horaire::get_all));;

    let app = Router::new()
        .nest("/api", api)
        .with_state(AppState { db, config })
        .layer(CorsLayer::permissive()); // dev uniquement

    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port)).await?;
    tracing::info!("API sur http://localhost:{port}/api");
    axum::serve(listener, app).await?;
    Ok(())
}