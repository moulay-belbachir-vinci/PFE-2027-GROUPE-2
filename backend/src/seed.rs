use sqlx::PgPool;
use uuid::Uuid;

use crate::utils::password::hash_password;

pub async fn create_admin_if_missing(pool: &PgPool) -> anyhow::Result<()> {
    let email = std::env::var("ADMIN_EMAIL")?.trim().to_lowercase();
    let password = std::env::var("ADMIN_PASSWORD")?;

    let password_hash = hash_password(&password)?;

    sqlx::query!(
        r#"
        INSERT INTO users (id, first_name, last_name, email, password_hash, birth_date, role)
        VALUES ($1, 'Admin', 'Kineline', $2, $3, '2000-01-01', 'admin')
        ON CONFLICT (email) DO NOTHING
        "#,
        Uuid::now_v7(),
        email,
        password_hash,
    )
        .execute(pool)
        .await?;

    Ok(())
}