mod app;
mod db;
mod controllers;
mod state;
mod models;
mod repositories;
mod seed;
mod utils;
mod dtos;
mod config;
mod errors;
mod extractors;
#[cfg(test)]
mod test_utils;

mod services;

use crate::state::AppState;
use seed::{create_admin_if_missing, create_demo_users_if_enabled, seed_activity_and_planning, seed_formulas};

use crate::config::Config;
use crate::seed::{seed_demo_data_if_enabled, seed_single_session_prices};
use crate::services::storage_service::S3Storage;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt::init();

    let config = Config::from_env()?;
    let port = config.port;

    let db = db::connect().await?;
    let storage = S3Storage::connect(&config.s3).await?;
    create_admin_if_missing(&db).await?;
    create_demo_users_if_enabled(&db).await?;
    seed_activity_and_planning(&db).await?;
    seed_formulas(&db).await?;
    seed_single_session_prices(&db).await?;
    seed_demo_data_if_enabled(&db, &storage).await?;

    let app = app::build_router(AppState::new(db, config, std::sync::Arc::new(storage)));

    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port)).await?;
    tracing::info!("API sur http://localhost:{port}/api");
    axum::serve(listener, app).await?;
    Ok(())
}
