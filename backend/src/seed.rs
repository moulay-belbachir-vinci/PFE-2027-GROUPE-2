use sqlx::PgPool;
use uuid::Uuid;

use crate::models::role::Role;
use crate::utils::password::hash_password;

pub async fn create_admin_if_missing(pool: &PgPool) -> anyhow::Result<()> {
    let email = std::env::var("ADMIN_EMAIL")?.trim().to_lowercase();
    let password = std::env::var("ADMIN_PASSWORD")?;

    let password_hash = hash_password(&password)?;

    sqlx::query!(
        r#"
        INSERT INTO users (id, first_name, last_name, email, password_hash, birth_date, role)
        VALUES ($1, 'Admin', 'Kineline', $2, $3, '2000-01-01', $4)
        ON CONFLICT (email) DO NOTHING
        "#,
        Uuid::now_v7(),
        email,
        password_hash,
        Role::Admin.as_str(),
    )
        .execute(pool)
        .await?;

    Ok(())
}

/// Comptes de démonstration (client + étudiant), créés seulement si `SEED_DEMO_USERS=true`.
/// Utiles en dev pour tester les rôles (ex. cas 403 des fichiers .http). Jamais en production !
pub async fn create_demo_users_if_enabled(pool: &PgPool) -> anyhow::Result<()> {
    let enabled = std::env::var("SEED_DEMO_USERS").is_ok_and(|v| v.trim() == "true");
    if !enabled {
        return Ok(());
    }

    let demo_users = [
        ("client@kineline.be", "client", "Client", Role::Client),
        ("student@kineline.be", "student", "Etudiant", Role::Student),
    ];

    for (email, password, first_name, role) in demo_users {
        sqlx::query!(
            r#"
            INSERT INTO users (id, first_name, last_name, email, password_hash, birth_date, role)
            VALUES ($1, $2, 'Demo', $3, $4, '2000-01-01', $5)
            ON CONFLICT (email) DO NOTHING
            "#,
            Uuid::now_v7(),
            first_name,
            email,
            hash_password(password)?,
            role.as_str(),
        )
        .execute(pool)
        .await?;
    }

    tracing::warn!("SEED_DEMO_USERS=true : comptes de démo client/student présents (dev uniquement)");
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