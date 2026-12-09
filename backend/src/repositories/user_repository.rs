use async_trait::async_trait;
use chrono::NaiveDate;
use sqlx::PgPool;
use uuid::Uuid;

use crate::dtos::user_response::UserResponse;
use crate::models::role::{Role, StaffRole};

#[cfg(test)]
use mockall::automock;

/// Données nécessaires pour authentifier un utilisateur
#[derive(Debug, Clone, sqlx::FromRow)]
pub struct UserCredentials {
    pub id: Uuid,
    pub password_hash: String,
    pub role: String,
}

/// Un compte à créer (le mot de passe est déjà hashé).
#[derive(Debug, Clone, PartialEq)]
pub struct NewUser {
    pub id: Uuid,
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub password_hash: String,
    pub birth_date: NaiveDate,
    pub role: Role,
}

/// accès aux utilisateurs, le trait permet de remplacer la base par un mock dans les tests
#[cfg_attr(test, automock)]
#[async_trait]
pub trait UserRepository: Send + Sync {
    /// Les comptes qui ont l'un de ces rôles, triés par nom puis prénom (liste vide -> aucun compte).
    async fn find_by_roles(&self, roles: Vec<Role>) -> Result<Vec<UserResponse>, sqlx::Error>;
    async fn find_by_id(&self, id: Uuid) -> Result<Option<UserResponse>, sqlx::Error>;
    async fn find_by_email(&self, email: &str) -> Result<Option<UserResponse>, sqlx::Error>;
    async fn find_password_hash_by_id(&self, id: Uuid) -> Result<Option<String>, sqlx::Error>;
    async fn update_password(&self, id: Uuid, password_hash: &str) -> Result<bool, sqlx::Error>;
    async fn find_credentials_by_email(
        &self,
        email: &str,
    ) -> Result<Option<UserCredentials>, sqlx::Error>;
    /// Le rôle actuel d'un utilisateur (None s'il n'existe plus). Relu à chaque requête authentifiée.
    async fn find_role_by_id(&self, id: Uuid) -> Result<Option<String>, sqlx::Error>;
    /// Crée un compte et le renvoie. None si l'email est déjà utilisé (aucune ligne créée).
    async fn create_user(&self, user: NewUser) -> Result<Option<UserResponse>, sqlx::Error>;
    /// Change le rôle d'un membre du personnel et renvoie le compte à jour.
    /// None si l'id n'existe pas OU si c'est un client (un client ne change jamais de rôle).
    async fn update_staff_role(&self, id: Uuid, role: StaffRole) -> Result<Option<UserResponse>, sqlx::Error>;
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
    async fn find_by_roles(&self, roles: Vec<Role>) -> Result<Vec<UserResponse>, sqlx::Error> {
        let roles: Vec<String> = roles.iter().map(|role| role.as_str().to_owned()).collect();
        // `= ANY($1)` : le rôle est l'un des éléments du tableau PostgreSQL passé en paramètre
        sqlx::query_as::<_, UserResponse>(
            r#"
            SELECT id, first_name, last_name, email, birth_date, role
            FROM users
            WHERE role = ANY($1::text[])
            ORDER BY last_name, first_name
            "#,
        )
        .bind(&roles)
        .fetch_all(&self.db)
        .await
    }

    async fn find_by_id(&self, id: Uuid) -> Result<Option<UserResponse>, sqlx::Error> {
        sqlx::query_as::<_, UserResponse>(
            r#"
            SELECT id, first_name, last_name, email, birth_date, role
            FROM users
            WHERE id = $1
            "#,
        )
        .bind(id)
        .fetch_optional(&self.db)
        .await
    }

    async fn find_by_email(&self, email: &str) -> Result<Option<UserResponse>, sqlx::Error> {
        sqlx::query_as::<_, UserResponse>(
            r#"
            SELECT id, first_name, last_name, email, birth_date, role
            FROM users
            WHERE email = $1
            "#,
        )
        .bind(email)
        .fetch_optional(&self.db)
        .await
    }

    async fn find_password_hash_by_id(&self, id: Uuid) -> Result<Option<String>, sqlx::Error> {
        sqlx::query_scalar("SELECT password_hash FROM users WHERE id = $1")
            .bind(id)
            .fetch_optional(&self.db)
            .await
    }

    async fn update_password(&self, id: Uuid, password_hash: &str) -> Result<bool, sqlx::Error> {
        let result = sqlx::query(
            r#"
            UPDATE users
            SET password_hash = $2, updated_at = now()
            WHERE id = $1
            "#,
        )
        .bind(id)
        .bind(password_hash)
        .execute(&self.db)
        .await?;

        Ok(result.rows_affected() > 0)
    }

    async fn find_credentials_by_email(
        &self,
        email: &str,
    ) -> Result<Option<UserCredentials>, sqlx::Error> {
        sqlx::query_as::<_, UserCredentials>(
            "SELECT id, password_hash, role FROM users WHERE email = $1",
        )
        .bind(email)
        .fetch_optional(&self.db)
        .await
    }

    async fn find_role_by_id(&self, id: Uuid) -> Result<Option<String>, sqlx::Error> {
        sqlx::query_scalar("SELECT role FROM users WHERE id = $1")
            .bind(id)
            .fetch_optional(&self.db)
            .await
    }

    async fn create_user(&self, user: NewUser) -> Result<Option<UserResponse>, sqlx::Error> {
        // ON CONFLICT (email) DO NOTHING : email déjà pris -> rien n'est inséré, RETURNING ne renvoie
        // aucune ligne -> None. Pas besoin d'analyser le message d'erreur de PostgreSQL.
        sqlx::query_as::<_, UserResponse>(
            r#"
            INSERT INTO users (id, first_name, last_name, email, password_hash, birth_date, role)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            ON CONFLICT (email) DO NOTHING
            RETURNING id, first_name, last_name, email, birth_date, role
            "#,
        )
        .bind(user.id)
        .bind(user.first_name)
        .bind(user.last_name)
        .bind(user.email)
        .bind(user.password_hash)
        .bind(user.birth_date)
        .bind(user.role.as_str())
        .fetch_optional(&self.db)
        .await
    }

    async fn update_staff_role(&self, id: Uuid, role: StaffRole) -> Result<Option<UserResponse>, sqlx::Error> {
        // RETURNING renvoie la ligne modifiée : pas besoin d'un SELECT en plus.
        // `role <> 'client'` : un client n'est jamais modifié, même par erreur.
        // Aucune ligne modifiée (id inconnu ou client) -> fetch_optional donne None.
        sqlx::query_as::<_, UserResponse>(
            r#"
            UPDATE users
            SET role = $2, updated_at = now()
            WHERE id = $1 AND role <> 'client'
            RETURNING id, first_name, last_name, email, birth_date, role
            "#,
        )
        .bind(id)
        .bind(Role::from(role).as_str())
        .fetch_optional(&self.db)
        .await
    }
}
