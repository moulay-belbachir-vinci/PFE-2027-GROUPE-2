use chrono::{Duration, Local};
use sqlx::PgPool;
use uuid::Uuid;

use crate::models::role::Role;
use crate::services::storage_service::FileStorage;
use crate::utils::password::hash_password;

/// Fenêtre des séances générées au démarrage lorsque le planning est vide (en jours autour d'aujourd'hui).
const SEED_SESSIONS_DAYS_BEFORE: i32 = 0;
const SEED_SESSIONS_DAYS_AFTER: i32 = 6;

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

    // Séances sur la semaine courante (J à J+6) lorsque le planning est vide :
    // remplit les tableaux de bord et les réservations immédiates tout en laissant la suite libre
    // pour démontrer « Générer le planning ».
    let has_sessions: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM session)")
        .fetch_one(&mut *tx)
        .await?;

    if !has_sessions {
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
    }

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

/// Génère un mini PDF 1.4 valide avec table xref exacte pour les pièces jointes de démo.
fn demo_certificate_pdf() -> Vec<u8> {
    let stream = b"BT /F1 16 Tf 72 760 Td (KineLine - Certificat medical de demonstration) Tj ET\n";
    let objects = [
        "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n".to_owned(),
        "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n".to_owned(),
        "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n".to_owned(),
        format!(
            "4 0 obj\n<< /Length {} >>\nstream\n{}endstream\nendobj\n",
            stream.len(),
            std::str::from_utf8(stream).expect("valid ASCII PDF stream"),
        ),
        "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n".to_owned(),
    ];

    let mut pdf = Vec::from(b"%PDF-1.4\n".as_slice());
    let mut offsets = Vec::with_capacity(objects.len());
    for obj in &objects {
        offsets.push(pdf.len());
        pdf.extend_from_slice(obj.as_bytes());
    }

    let xref_offset = pdf.len();
    pdf.extend_from_slice(format!("xref\n0 {}\n0000000000 65535 f \n", objects.len() + 1).as_bytes());
    for offset in offsets {
        pdf.extend_from_slice(format!("{offset:010} 00000 n \n").as_bytes());
    }
    pdf.extend_from_slice(
        format!(
            "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n",
            objects.len() + 1
        )
        .as_bytes(),
    );
    pdf
}

/// Assure qu'un client de démo possède un abonnement actif sur `activity_name`
/// (optionnellement avec une réservation sur la prochaine séance planifiée) et renvoie son id.
async fn seed_demo_subscription_for_user(
    pool: &PgPool,
    client_id: Uuid,
    recorder_id: Option<Uuid>,
    activity_name: &str,
    reserve_one_upcoming: bool,
) -> anyhow::Result<Option<Uuid>> {
    if let Some(existing_id) = sqlx::query_scalar::<_, Uuid>(
        r#"
        SELECT s.id
        FROM subscription s
        JOIN activity a ON a.id = s.activity_id
        WHERE s.user_id = $1 AND a.name = $2 AND s.status = 'active'
        LIMIT 1
        "#,
    )
    .bind(client_id)
    .bind(activity_name)
    .fetch_optional(pool)
    .await?
    {
        return Ok(Some(existing_id));
    }

    let Some((formula_id, activity_id, session_count, price_cents)) =
        sqlx::query_as::<_, (Uuid, Uuid, i32, i32)>(
            r#"
            SELECT f.id, f.activity_id, f.session_count, f.price_cents
            FROM formula f
            JOIN activity a ON a.id = f.activity_id
            WHERE a.name = $1 AND f.active = TRUE
            ORDER BY f.price_cents ASC
            LIMIT 1
            "#,
        )
        .bind(activity_name)
        .fetch_optional(pool)
        .await?
    else {
        return Ok(None);
    };

    let upcoming_session_id = if reserve_one_upcoming {
        sqlx::query_scalar::<_, Uuid>(
            r#"
            SELECT s.id
            FROM session s
            JOIN schedule sc ON sc.id = s.schedule_id
            WHERE sc.activity_id = $1
              AND s.status = 'PLANNED'
              AND s.start_datetime > (now() AT TIME ZONE 'Europe/Brussels')
            ORDER BY s.start_datetime ASC
            LIMIT 1
            "#,
        )
        .bind(activity_id)
        .fetch_optional(pool)
        .await?
    } else {
        None
    };

    let remaining_sessions = if upcoming_session_id.is_some() {
        (session_count - 1).max(0)
    } else {
        session_count
    };

    let sub_id = Uuid::now_v7();
    let payment_id = Uuid::now_v7();
    let start_date = Local::now().date_naive();

    let mut tx = pool.begin().await?;

    sqlx::query(
        r#"
        INSERT INTO subscription (
            id, user_id, formula_id, activity_id, price_paid_cents,
            remaining_sessions, start_date, end_date, status, validity
        )
        SELECT
            $1, $2, f.id, f.activity_id, $3,
            $4, $5, ($5::date + f.validity)::date, 'active'::subscription_status, f.validity
        FROM formula f
        WHERE f.id = $6
        "#,
    )
    .bind(sub_id)
    .bind(client_id)
    .bind(price_cents)
    .bind(remaining_sessions)
    .bind(start_date)
    .bind(formula_id)
    .execute(&mut *tx)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO payment (
            id, user_id, subscription_id, reservation_id, amount_cents,
            payment_type, status, recorded_by, paid_at
        )
        VALUES ($1, $2, $3, NULL, $4, 'cash'::payment_type, 'succeeded'::payment_status, $5, now())
        "#,
    )
    .bind(payment_id)
    .bind(client_id)
    .bind(sub_id)
    .bind(price_cents)
    .bind(recorder_id)
    .execute(&mut *tx)
    .await?;

    if let Some(session_id) = upcoming_session_id {
        sqlx::query(
            r#"
            INSERT INTO reservation (user_id, session_id, with_subscription, subscription_id, status)
            VALUES ($1, $2, TRUE, $3, 'CONFIRMED')
            "#,
        )
        .bind(client_id)
        .bind(session_id)
        .bind(sub_id)
        .execute(&mut *tx)
        .await?;
    }

    tx.commit().await?;
    Ok(Some(sub_id))
}

async fn seed_demo_deferral_for_user(
    pool: &PgPool,
    storage: &dyn FileStorage,
    user_id: Uuid,
    first_name: &str,
    last_name: &str,
    sub_id: Uuid,
    activity_name: &str,
) -> anyhow::Result<()> {
    let deferral_id = Uuid::now_v7();
    let file_key = format!("subscription-deferrals/{deferral_id}.pdf");
    let pdf = demo_certificate_pdf();
    let size_bytes = pdf.len() as i64;

    storage.put(&file_key, pdf, "application/pdf").await?;

    let start_date = Local::now().date_naive() + Duration::days(1);
    let end_date = start_date + Duration::days(6);
    let incapacity_days = (end_date - start_date).num_days() as i32 + 1;
    let bell_message = format!(
        "{first_name} {last_name} a demandé un report pour {activity_name} (du {} au {}, {incapacity_days} jours).",
        start_date.format("%d/%m/%Y"),
        end_date.format("%d/%m/%Y"),
    );

    let mut tx = pool.begin().await?;

    if let Err(err) = sqlx::query(
        r#"
        INSERT INTO subscription_deferral (
            id, subscription_id, user_id,
            incapacity_start_date, incapacity_end_date, incapacity_days,
            comment, file_key, file_name, content_type, size_bytes, status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'application/pdf', $10, 'PENDING')
        "#,
    )
    .bind(deferral_id)
    .bind(sub_id)
    .bind(user_id)
    .bind(start_date)
    .bind(end_date)
    .bind(incapacity_days)
    .bind("Certificat médical — entorse (démo)")
    .bind(&file_key)
    .bind("certificat_medical_demo.pdf")
    .bind(size_bytes)
    .execute(&mut *tx)
    .await
    {
        let _ = storage.delete(&file_key).await;
        return Err(err.into());
    }

    sqlx::query(
        r#"
        INSERT INTO notification (user_id, title, message)
        SELECT id, 'Nouvelle demande de report', $1
        FROM users
        WHERE role = $2
        "#,
    )
    .bind(&bell_message)
    .bind(Role::Admin.as_str())
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;
    Ok(())
}

/// Données de démo lorsque `SEED_DEMO_USERS=true` :
/// - `client@kineline.be` : abonnement actif Aquapower + 1 réservation (si aucun abonnement en base)
/// - `jawadtemsa@gmail.com` : abonnement actif Aquapower + 1 demande de report PENDING avec PDF dans S3/MinIO
///   et alerte dans la cloche admin (si aucune demande de report en base)
/// Laisse Aquagym et Aquabike disponibles pour les ventes au guichet ou en ligne pendant la démo.
pub async fn seed_demo_data_if_enabled(pool: &PgPool, storage: &dyn FileStorage) -> anyhow::Result<()> {
    let enabled = std::env::var("SEED_DEMO_USERS").is_ok_and(|v| v.trim() == "true");
    if !enabled {
        return Ok(());
    }

    let recorder_id =
        sqlx::query_scalar::<_, Uuid>("SELECT id FROM users WHERE email = 'student@kineline.be'")
            .fetch_optional(pool)
            .await?;

    let has_subscriptions: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM subscription)")
        .fetch_one(pool)
        .await?;
    if !has_subscriptions {
        if let Some(client_id) =
            sqlx::query_scalar::<_, Uuid>("SELECT id FROM users WHERE email = 'client@kineline.be'")
                .fetch_optional(pool)
                .await?
        {
            if seed_demo_subscription_for_user(pool, client_id, recorder_id, "Aquapower", true)
                .await?
                .is_some()
            {
                tracing::info!("Données de démo initiales créées pour client@kineline.be (Aquapower)");
            }
        }
    }

    let has_deferrals: bool =
        sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM subscription_deferral)")
            .fetch_one(pool)
            .await?;
    if !has_deferrals {
        if let Some((jawad_id, first_name, last_name)) = sqlx::query_as::<_, (Uuid, String, String)>(
            "SELECT id, first_name, last_name FROM users WHERE email = 'jawadtemsa@gmail.com'",
        )
        .fetch_optional(pool)
        .await?
        {
            if let Some(sub_id) =
                seed_demo_subscription_for_user(pool, jawad_id, recorder_id, "Aquapower", false).await?
            {
                seed_demo_deferral_for_user(
                    pool,
                    storage,
                    jawad_id,
                    &first_name,
                    &last_name,
                    sub_id,
                    "Aquapower",
                )
                .await?;
                tracing::info!(
                    "Demande de report de démo PENDING créée pour jawadtemsa@gmail.com (Aquapower)"
                );
            }
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::demo_certificate_pdf;
    use crate::utils::upload::FileKind;

    #[test]
    fn demo_pdf_is_detected_as_valid_pdf() {
        let pdf = demo_certificate_pdf();
        assert_eq!(FileKind::detect(&pdf), Some(FileKind::Pdf));
        let text = std::str::from_utf8(&pdf).expect("ASCII PDF");
        assert!(text.contains("startxref"));
        assert!(text.ends_with("%%EOF\n"));
    }
}