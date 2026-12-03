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
#[cfg(test)]
mod test_utils;

use crate::state::AppState;
use seed::{create_admin_if_missing, seed_activity_and_planning};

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

    let app = app::build_router(AppState::new(db, config));

    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port)).await?;
    tracing::info!("API sur http://localhost:{port}/api");
    axum::serve(listener, app).await?;
    Ok(())
}
