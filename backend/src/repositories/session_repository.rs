use sqlx::PgPool;
use crate::models::session::Session;

pub async fn create_sessions(db: &PgPool) -> Result<Vec<Session>, sqlx::Error> {
    
}