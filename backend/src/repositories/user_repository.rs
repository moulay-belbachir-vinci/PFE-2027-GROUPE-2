use async_trait::async_trait;
use sqlx::PgPool;
use uuid::Uuid;

use crate::dtos::user_response::UserResponse;

#[cfg(test)]
use mockall::automock;

/// Données nécessaires pour authentifier un utilisateur
#[derive(Debug, Clone)]
pub struct UserCredentials {
    pub id: Uuid,
    pub password_hash: String,
    pub role: String,
}

/// accès aux utilisateurs, le trait permet de remplacer la base par un mock dans les tests
#[cfg_attr(test, automock)]
#[async_trait]
pub trait UserRepository: Send + Sync {
    async fn find_all(&self) -> Result<Vec<UserResponse>, sqlx::Error>;
    async fn find_by_id(&self, id: Uuid) -> Result<Option<UserResponse>, sqlx::Error>;
    async fn find_credentials_by_email(
        &self,
        email: &str,
    ) -> Result<Option<UserCredentials>, sqlx::Error>;
}

pub struct PgUserRepository {
    db: PgPool,
}

impl PgUserRepository {
    pub fn new(db: PgPool) -> Self {
        Self { db }
    }
}

#[async_trait]
impl UserRepository for PgUserRepository {
    async fn find_all(&self) -> Result<Vec<UserResponse>, sqlx::Error> {
        sqlx::query_as!(
            UserResponse,
            r#"
            SELECT id, first_name, last_name, email, birth_date, role
            FROM users
            ORDER BY created_at
            "#
        )
        .fetch_all(&self.db)
        .await
    }

    async fn find_by_id(&self, id: Uuid) -> Result<Option<UserResponse>, sqlx::Error> {
        sqlx::query_as!(
            UserResponse,
            r#"
            SELECT id, first_name, last_name, email, birth_date, role
            FROM users
            WHERE id = $1
            "#,
            id
        )
        .fetch_optional(&self.db)
        .await
    }

    async fn find_credentials_by_email(
        &self,
        email: &str,
    ) -> Result<Option<UserCredentials>, sqlx::Error> {
        sqlx::query_as!(
            UserCredentials,
            "SELECT id, password_hash, role FROM users WHERE email = $1",
            email
        )
        .fetch_optional(&self.db)
        .await
    }
}
