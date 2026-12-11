use chrono::{NaiveDate, NaiveDateTime};
use sqlx::PgPool;
use uuid::Uuid;
use crate::dtos::session_request::SessionRequest;
use crate::models::schedule::Schedule;
use crate::models::session::Session;

/// Séances dont le début tombe entre `from` et `to` (bornes incluses, en jours).
pub async fn get_sessions_between(db: &PgPool, from: NaiveDate, to: NaiveDate) -> Result<Vec<Session>,sqlx::Error> {
    let sessions = sqlx::query_as::<_, Session>(
        "SELECT
            s.id,
            s.schedule_id,
            sc.activity_id AS activity_id,
            a.name AS activity_name,
            s.start_datetime,
            s.end_datetime,
            s.capacity,
            s.status
        FROM session s
        INNER JOIN schedule sc ON s.schedule_id = sc.id
        INNER JOIN activity a ON sc.activity_id = a.id
        WHERE s.start_datetime >= $1::date
          AND s.start_datetime < $2::date + 1
        ORDER BY s.start_datetime;"
    )
        .bind(from)
        .bind(to)
        .fetch_all(db)
        .await?;

    Ok(sessions)
}
pub async fn get_by_activity_id_sessions(db: &PgPool,id_activity: Uuid) -> Result<Vec<Session>,sqlx::Error> {
    let sessions = sqlx::query_as::<_, Session>(
        "SELECT
            s.id,
            s.schedule_id,
            s.start_datetime,
            s.end_datetime,
            s.capacity,
            s.status
        FROM session s
        JOIN schedule sc ON sc.id = s.schedule_id
        WHERE sc.activity_id = $1
        ORDER BY s.start_datetime"
    )
        .bind(id_activity)
        .fetch_all(db)
        .await?;

    Ok(sessions)
}
pub async fn create_sessions(db: &PgPool,
                             schedule_id: Uuid, current_date_start: NaiveDateTime,
                             current_date_end: NaiveDateTime) -> Result<u64, sqlx::Error> {
    let result = sqlx::query("INSERT INTO session (
            schedule_id,
            start_datetime,
            end_datetime
        ) VALUES ($1, $2, $3)
         ON CONFLICT (schedule_id, start_datetime) DO NOTHING"
    ).bind(schedule_id)
        .bind(current_date_start)
        .bind(current_date_end)
        .execute(db)
        .await?;
    let rows = result.rows_affected();
    Ok(rows)
}

pub async fn cancel_sessions_in_period(
    db: &PgPool,
    start_date: NaiveDate,
    end_date: NaiveDate,
) -> Result<u64, sqlx::Error> {
    let result = sqlx::query(
        "UPDATE session
         SET status = 'CANCELED'
         WHERE start_datetime::date BETWEEN $1 AND $2
         AND status = 'PLANNED'"
    )
        .bind(start_date)
        .bind(end_date)
        .execute(db)
        .await?;

    Ok(result.rows_affected())
}

pub async fn find_planned_ids_in_period(
    db: &PgPool,
    start_date: NaiveDate,
    end_date: NaiveDate,
) -> Result<Vec<Uuid>, sqlx::Error> {
    sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM session WHERE start_datetime::date BETWEEN $1 AND $2 AND status = 'PLANNED'",
    )
        .bind(start_date)
        .bind(end_date)
        .fetch_all(db)
        .await
}