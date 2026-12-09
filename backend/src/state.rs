use std::sync::Arc;

use sqlx::PgPool;

use crate::config::Config;
use crate::repositories::health_repository::{HealthRepository, PgHealthRepository};
use crate::repositories::notification_repository::{
    NotificationRepository, PgNotificationRepository,
};
use crate::repositories::password_reset_repository::{
    PasswordResetRepository, PgPasswordResetRepository,
};
use crate::repositories::user_repository::{PgUserRepository, UserRepository};
use crate::services::email_service::{EmailService, MailjetEmailService};

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub config: Config,
    pub users: Arc<dyn UserRepository>,
    pub health: Arc<dyn HealthRepository>,
    pub notifications: Arc<dyn NotificationRepository>,
    pub password_resets: Arc<dyn PasswordResetRepository>,
    pub email: Arc<dyn EmailService>,
}

impl AppState {
    /// État de production : les repositories parlent à PostgreSQL.
    pub fn new(db: PgPool, config: Config) -> Self {
        let email = Arc::new(MailjetEmailService::new(config.mailjet.clone()));
        Self {
            users: Arc::new(PgUserRepository::new(db.clone())),
            health: Arc::new(PgHealthRepository::new(db.clone())),
            notifications: Arc::new(PgNotificationRepository::new(db.clone())),
            password_resets: Arc::new(PgPasswordResetRepository::new(db.clone())),
            email,
            db,
            config,
        }
    }
}
