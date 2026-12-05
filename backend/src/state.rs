use std::sync::Arc;

use sqlx::PgPool;

use crate::config::Config;
use crate::repositories::health_repository::{HealthRepository, PgHealthRepository};
use crate::repositories::user_repository::{PgUserRepository, UserRepository};

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub config: Config,
    pub users: Arc<dyn UserRepository>,
    pub health: Arc<dyn HealthRepository>,
}

impl AppState {
    /// État de production : les repositories parlent à PostgreSQL.
    pub fn new(db: PgPool, config: Config) -> Self {
        Self {
            users: Arc::new(PgUserRepository::new(db.clone())),
            health: Arc::new(PgHealthRepository::new(db.clone())),
            db,
            config,
        }
    }
}
