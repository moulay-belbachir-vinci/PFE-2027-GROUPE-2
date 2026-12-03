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

pub async fn seed_activity_and_planning(pool: &PgPool) -> anyhow::Result<()> {
    let mut tx = pool.begin().await?;

    // activite.nom n'a pas de contrainte unique, on évite les doublons avec NOT EXISTS
    sqlx::query!(
        r#"
        INSERT INTO activite (nom)
        SELECT v.nom
        FROM (VALUES ('Aquabike'), ('Aquagym'), ('Aquapower')) AS v(nom)
        WHERE NOT EXISTS (
            SELECT 1 FROM activite a WHERE a.nom = v.nom
        )
        "#
    )
        .execute(&mut *tx)
        .await?;

    // On récupère l'id d'Aquapower via son nom plutôt que de supposer qu'il vaut 3
    sqlx::query!(
        r#"
        INSERT INTO horaire (activite_id, jour_semaine, heure_debut, heure_fin)
        SELECT a.id, v.jour_semaine, v.heure_debut::time, v.heure_fin::time
        FROM activite a
        CROSS JOIN (VALUES
            (2, '18:30', '19:15'),
            (2, '19:15', '20:00'),
            (4, '18:30', '19:15'),
            (4, '19:15', '20:00')
        ) AS v(jour_semaine, heure_debut, heure_fin)
        WHERE a.nom = 'Aquapower'
        ON CONFLICT (activite_id, jour_semaine, heure_debut, heure_fin) DO NOTHING
        "#
    )
        .execute(&mut *tx)
        .await?;

    tx.commit().await?;

    Ok(())
}