use sqlx::PgPool;
use uuid::Uuid;

use crate::models::role::Role;
use crate::utils::password::hash_password;

/// Fenêtre des séances générées au démarrage, en jours autour d'aujourd'hui.
const SEED_SESSIONS_DAYS_BEFORE: i32 = 14;
const SEED_SESSIONS_DAYS_AFTER: i32 = 60;

pub async fn create_admin_if_missing(pool: &PgPool) -> anyhow::Result<()> {
    let email = std::env::var("ADMIN_EMAIL")?.trim().to_lowercase();
    let password = std::env::var("ADMIN_PASSWORD")?;

    let password_hash = hash_password(&password)?;

    sqlx::query(
        r#"
        INSERT INTO users (id, first_name, last_name, email, password_hash, birth_date, role)
        VALUES ($1, 'Admin', 'Kineline', $2, $3, '2000-01-01', $4)
        ON CONFLICT (email) DO NOTHING
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(email)
    .bind(password_hash)
    .bind(Role::Admin.as_str())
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
        ("jawadtemsa@gmail.com", "client", "Jawad", Role::Client),
    ];

    for (email, password, first_name, role) in demo_users {
        sqlx::query(
            r#"
            INSERT INTO users (id, first_name, last_name, email, password_hash, birth_date, role)
            VALUES ($1, $2, 'Demo', $3, $4, '2000-01-01', $5)
            ON CONFLICT (email) DO NOTHING
            "#,
        )
        .bind(Uuid::now_v7())
        .bind(first_name)
        .bind(email)
        .bind(hash_password(password)?)
        .bind(role.as_str())
        .execute(pool)
        .await?;
    }

    tracing::warn!("SEED_DEMO_USERS=true : comptes de démo client/student présents (dev uniquement)");
    Ok(())
}

pub async fn seed_activity_and_planning(pool: &PgPool) -> anyhow::Result<()> {
    let mut tx = pool.begin().await?;

    // Insert activities without creating duplicates
    sqlx::query(
        r#"
        INSERT INTO activity (name)
        SELECT v.name
        FROM (VALUES ('Aquabike'), ('Aquagym'), ('Aquapower')) AS v(name)
        WHERE NOT EXISTS (
            SELECT 1 FROM activity a WHERE a.name = v.name
        )
        "#,
    )
    .execute(&mut *tx)
    .await?;

    // Insert Aquapower schedules
    sqlx::query(
        r#"
        INSERT INTO schedule (
            activity_id,
            day_of_week,
            start_time,
            end_time
        )
        SELECT
            a.id,
            v.day_of_week,
            v.start_time::time,
            v.end_time::time
        FROM activity a
        CROSS JOIN (VALUES
            (2, '18:30', '19:15'),
            (2, '19:15', '20:00'),
            (4, '18:30', '19:15'),
            (4, '19:15', '20:00')
        ) AS v(day_of_week, start_time, end_time)
        WHERE a.name = 'Aquapower'
        ON CONFLICT (
            activity_id,
            day_of_week,
            start_time,
            end_time
        ) DO NOTHING
        "#,
    )
    .execute(&mut *tx)
    .await?;
    // Insert Aquagym schedules
    sqlx::query(
        r#"
        INSERT INTO schedule (
            activity_id,
            day_of_week,
            start_time,
            end_time
        )
        SELECT
            a.id,
            v.day_of_week,
            v.start_time::time,
            v.end_time::time
        FROM activity a
        CROSS JOIN (VALUES
            (1, '13:00', '13:45'),
            (1, '13:45', '14:30'),
            (2, '09:45', '10:30'),
            (2, '10:30', '11:15'),
            (4, '10:00', '10:45'),
            (4, '10:45', '11:30')
        ) AS v(day_of_week, start_time, end_time)
        WHERE a.name = 'Aquagym'
        ON CONFLICT (
            activity_id,
            day_of_week,
            start_time,
            end_time
        ) DO NOTHING
        "#,
    )
    .execute(&mut *tx)
    .await?;
    // Insert Aquabike schedules
    sqlx::query(
        r#"
        INSERT INTO schedule (
            activity_id,
            day_of_week,
            start_time,
            end_time
        )
        SELECT
            a.id,
            v.day_of_week,
            v.start_time::time,
            v.end_time::time
        FROM activity a
        CROSS JOIN (VALUES
            (1, '18:30', '19:15'),
            (1, '19:30', '20:15'),
            (1, '20:15', '21:00'),
            (3, '17:45', '18:30'),
            (3, '18:30', '19:15'),
            (3, '19:30', '20:15'),
            (3, '20:15', '21:00'),
            (5, '12:30', '13:15'),
            (6, '09:00', '09:45'),
            (6, '09:45', '10:30'),
            (6, '10:30', '11:15')
        ) AS v(day_of_week, start_time, end_time)
        WHERE a.name = 'Aquabike'
        ON CONFLICT (
            activity_id,
            day_of_week,
            start_time,
            end_time
        ) DO NOTHING
        "#,
    )
    .execute(&mut *tx)
    .await?;

    // Séances de J-14 à J+60 à partir des créneaux actifs, recalculées à chaque démarrage :
    // le planning couvre toujours la période courante (historique récent + semaines à venir),
    // ce qu'attend aussi le script de démo backend/rest/demo-global.sql.
    sqlx::query(
        r#"
        INSERT INTO session (
            schedule_id,
            start_datetime,
            end_datetime,
            capacity,
            status
        )
        SELECT
            s.id,
            d.session_date::date + s.start_time,
            d.session_date::date + s.end_time,
            16,
            'PLANNED'
        FROM schedule s
        CROSS JOIN generate_series(
            current_date - $1::int,
            current_date + $2::int,
            INTERVAL '1 day'
        ) AS d(session_date)
        WHERE s.active = TRUE
          AND EXTRACT(ISODOW FROM d.session_date)::smallint = s.day_of_week
          AND NOT EXISTS (
              SELECT 1
              FROM closure c
              WHERE c.active
                AND d.session_date::date BETWEEN c.start_date AND c.end_date
          )
        ON CONFLICT (schedule_id, start_datetime) DO NOTHING
        "#,
    )
    .bind(SEED_SESSIONS_DAYS_BEFORE)
    .bind(SEED_SESSIONS_DAYS_AFTER)
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;

    Ok(())
}

pub async fn seed_formulas(pool: &PgPool) -> anyhow::Result<()> {
    sqlx::query(
        r#"
        INSERT INTO formula (activity_id, description, session_count, price_cents, validity)
        SELECT a.id, v.description, v.session_count, v.price_cents, v.validity::interval
        FROM (VALUES
            ('Aquagym',   '10 séances (12 semaines)', 10,   10500, '12 weeks'),
            ('Aquagym',   '20 séances (20 semaines)', 20,   20000, '20 weeks'),
            ('Aquagym',   '40 séances (12 mois)',     40,   38000, '12 months'),
            ('Aquapower', '10 séances (6 semaines)',  10,   10500, '6 weeks'),
            ('Aquapower', '10 séances (15 semaines)', 10,   12000, '15 weeks'),
            ('Aquapower', '20 séances (25 semaines)', 20,   23000, '25 weeks'),
            ('Aquapower', '40 séances (1 an)',        40,   43000, '1 year'),
            ('Aquabike',  '10 séances (5 semaines)',  10,   11000, '5 weeks'),
            ('Aquabike',  '10 séances (14 semaines)', 10,   14000, '14 weeks'),
            ('Aquabike',  '10 séances (5 mois)',      10,   25000, '5 months'),
            ('Aquabike',  'Abonnement annuel',        40 , 42000, '1 year')
        ) AS v(activity_name, description, session_count, price_cents, validity)
        JOIN activity a ON a.name = v.activity_name
        WHERE NOT EXISTS (SELECT 1 FROM formula)
        "#
    )
        .execute(pool)
        .await?;

    Ok(())
}

/// Single-session prices from the client's presentation (Aquabike 17 €, Aquagym 13 €, Aquapower 14 €).
pub async fn seed_single_session_prices(pool: &PgPool) -> anyhow::Result<()> {
    sqlx::query(
        r#"
        UPDATE activity a
        SET single_session_price_cents = v.price_cents
        FROM (VALUES ('Aquabike', 1700), ('Aquagym', 1300), ('Aquapower', 1400)) AS v(name, price_cents)
        WHERE a.name = v.name AND a.single_session_price_cents IS NULL
        "#,
    )
        .execute(pool)
        .await?;
    Ok(())
}