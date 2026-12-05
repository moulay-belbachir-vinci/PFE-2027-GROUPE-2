use async_trait::async_trait;
use sqlx::PgPool;

#[cfg(test)]
use mockall::automock;

/// Vérifie la disponibilité de la base, mockable dans les tests
#[cfg_attr(test, automock)]
#[async_trait]
pub trait HealthRepository: Send + Sync {
    async fn ping(&self) -> bool;
}

pub struct PgHealthRepository {
    db: PgPool,
}

impl PgHealthRepository {
    pub fn new(db: PgPool) -> Self {
        Self { db }
    }
}

#[async_trait]
impl HealthRepository for PgHealthRepository {
    async fn ping(&self) -> bool {
        sqlx::query("SELECT 1").execute(&self.db).await.is_ok()
    }
}
