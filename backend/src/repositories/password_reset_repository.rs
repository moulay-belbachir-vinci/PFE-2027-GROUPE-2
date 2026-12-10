use async_trait::async_trait;
use chrono::{DateTime, Utc};
use sqlx::PgPool;
use uuid::Uuid;

#[cfg(test)]
use mockall::automock;

/// Gestion des codes temporaires de réinitialisation de mot de passe, mockable dans les tests.
#[cfg_attr(test, automock)]
#[async_trait]
pub trait PasswordResetRepository: Send + Sync {
    /// Invalide les anciens codes non utilisés de cet utilisateur et enregistre le nouveau hash.
    async fn create_code(
        &self,
        user_id: Uuid,
        code_hash: &str,
        expires_at: DateTime<Utc>,
    ) -> Result<(), sqlx::Error>;

    /// Consomme le dernier code actif correspondant à `code_hash`.
    /// Renvoie `true` si un code valide (non expiré, non utilisé) a été consommé.
    async fn consume_valid_code(
        &self,
        user_id: Uuid,
        code_hash: &str,
    ) -> Result<bool, sqlx::Error>;
}

pub struct PgPasswordResetRepository {
    db: PgPool,
}

impl PgPasswordResetRepository {
    pub fn new(db: PgPool) -> Self {
        Self { db }
    }
}

#[async_trait]
impl PasswordResetRepository for PgPasswordResetRepository {
    async fn create_code(
        &self,
        user_id: Uuid,
        code_hash: &str,
        expires_at: DateTime<Utc>,
    ) -> Result<(), sqlx::Error> {
        let mut tx = self.db.begin().await?;

        sqlx::query(
            r#"
            UPDATE password_reset_code
            SET used_at = now()
            WHERE user_id = $1 AND used_at IS NULL
            "#,
        )
        .bind(user_id)
        .execute(&mut *tx)
        .await?;

        sqlx::query(
            r#"
            INSERT INTO password_reset_code (user_id, code_hash, expires_at)
            VALUES ($1, $2, $3)
            "#,
        )
        .bind(user_id)
        .bind(code_hash)
        .bind(expires_at)
        .execute(&mut *tx)
        .await?;

        tx.commit().await?;
        Ok(())
    }

    async fn consume_valid_code(
        &self,
        user_id: Uuid,
        code_hash: &str,
    ) -> Result<bool, sqlx::Error> {
        let consumed: Option<Uuid> = sqlx::query_scalar(
            r#"
            UPDATE password_reset_code
            SET used_at = now()
            WHERE id = (
                SELECT id
                FROM password_reset_code
                WHERE user_id = $1
                  AND code_hash = $2
                  AND used_at IS NULL
                  AND expires_at > now()
                ORDER BY created_at DESC
                LIMIT 1
            )
            RETURNING id
            "#,
        )
        .bind(user_id)
        .bind(code_hash)
        .fetch_optional(&self.db)
        .await?;

        Ok(consumed.is_some())
    }
}
