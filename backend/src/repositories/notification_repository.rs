use async_trait::async_trait;
use sqlx::PgPool;
use uuid::Uuid;

use crate::models::notification::Notification;

#[cfg(test)]
use mockall::automock;

/// Accès aux notifications in-app, mockable dans les tests unitaires.
#[cfg_attr(test, automock)]
#[async_trait]
pub trait NotificationRepository: Send + Sync {
    async fn create_for_users(
        &self,
        user_ids: &[Uuid],
        title: &str,
        message: &str,
    ) -> Result<Vec<Notification>, sqlx::Error>;
    async fn find_by_user(&self, user_id: Uuid) -> Result<Vec<Notification>, sqlx::Error>;
    async fn mark_as_read(
        &self,
        id: Uuid,
        user_id: Uuid,
    ) -> Result<Option<Notification>, sqlx::Error>;
    async fn mark_all_as_read(&self, user_id: Uuid) -> Result<u64, sqlx::Error>;
}

pub struct PgNotificationRepository {
    db: PgPool,
}

impl PgNotificationRepository {
    pub fn new(db: PgPool) -> Self {
        Self { db }
    }
}

#[async_trait]
impl NotificationRepository for PgNotificationRepository {
    async fn create_for_users(
        &self,
        user_ids: &[Uuid],
        title: &str,
        message: &str,
    ) -> Result<Vec<Notification>, sqlx::Error> {
        if user_ids.is_empty() {
            return Ok(Vec::new());
        }

        sqlx::query_as::<_, Notification>(
            r#"
            INSERT INTO notification (user_id, title, message)
            SELECT u_id, $2, $3
            FROM UNNEST($1::uuid[]) AS u_id
            RETURNING id, user_id, title, message, is_read, created_at
            "#,
        )
        .bind(user_ids)
        .bind(title)
        .bind(message)
        .fetch_all(&self.db)
        .await
    }

    async fn find_by_user(&self, user_id: Uuid) -> Result<Vec<Notification>, sqlx::Error> {
        sqlx::query_as::<_, Notification>(
            r#"
            SELECT id, user_id, title, message, is_read, created_at
            FROM notification
            WHERE user_id = $1
            ORDER BY created_at DESC
            "#,
        )
        .bind(user_id)
        .fetch_all(&self.db)
        .await
    }

    async fn mark_as_read(
        &self,
        id: Uuid,
        user_id: Uuid,
    ) -> Result<Option<Notification>, sqlx::Error> {
        sqlx::query_as::<_, Notification>(
            r#"
            UPDATE notification
            SET is_read = TRUE
            WHERE id = $1 AND user_id = $2
            RETURNING id, user_id, title, message, is_read, created_at
            "#,
        )
        .bind(id)
        .bind(user_id)
        .fetch_optional(&self.db)
        .await
    }

    async fn mark_all_as_read(&self, user_id: Uuid) -> Result<u64, sqlx::Error> {
        let result = sqlx::query(
            r#"
            UPDATE notification
            SET is_read = TRUE
            WHERE user_id = $1 AND is_read = FALSE
            "#,
        )
        .bind(user_id)
        .execute(&self.db)
        .await?;

        Ok(result.rows_affected())
    }
}
