use chrono::{NaiveDate, NaiveDateTime, NaiveTime};
use sqlx::PgPool;
use uuid::Uuid;
use crate::dtos::session_request::SessionRequest;
use crate::models::schedule::Schedule;

pub async fn get_all(db: &PgPool) -> Result<Vec<Schedule>, sqlx::Error> {
    let schedules = sqlx::query_as::<_, Schedule>(
        "SELECT
            s.id,
            s.activity_id,
            a.name AS activity_name,
            s.day_of_week,
            s.start_time,
            s.end_time,
            s.active
        FROM schedule s
        JOIN activity a ON a.id = s.activity_id
        ORDER BY a.name, s.day_of_week, s.start_time"
    )
        .fetch_all(db)
        .await?;

    Ok(schedules)
}

pub async fn get_by_activity_id(db: &PgPool,id_activity: Uuid) -> Result<Vec<Schedule>,sqlx::Error> {
    let schedules = sqlx::query_as::<_, Schedule>(
        "SELECT
            s.id,
            s.activity_id,
            a.name AS activity_name,
            s.day_of_week,
            s.start_time,
            s.end_time,
            s.active
        FROM schedule s
        JOIN activity a ON a.id = s.activity_id
        WHERE a.id = $1
        AND s.active = true
        ORDER BY a.name, s.day_of_week, s.start_time"
    )
        .bind(id_activity)
        .fetch_all(db)
        .await?;

    Ok(schedules)
}

pub async fn create_schedules(db: &PgPool,activity_id: Uuid, day_of_week: i16,
                              start_time: NaiveTime, end_time: NaiveTime) -> Result<u64, sqlx::Error> {
    let result = sqlx::query(
        "INSERT INTO schedule (
        activity_id,
        day_of_week,
        start_time,
        end_time
    ) VALUES ($1, $2, $3, $4)
    ON CONFLICT (activity_id, day_of_week, start_time, end_time)
    DO UPDATE SET active = true"
    )
        .bind(activity_id)
        .bind(day_of_week)
        .bind(start_time)
        .bind(end_time)
        .execute(db)
        .await?;
    let rows = result.rows_affected();
    Ok(rows)
}

pub async fn disabled_schedule(
    db: &PgPool,activity_id: Uuid, day_of_week: i16,
    start_time: NaiveTime, end_time: NaiveTime
) -> Result<u64, sqlx::Error> {
    let result = sqlx::query(
        "UPDATE schedule
         SET active = false
          WHERE activity_id = $1
         AND day_of_week = $2
         AND start_time = $3
         AND end_time = $4 "
    )
        .bind(activity_id)
        .bind(day_of_week)
        .bind(start_time)
        .bind(end_time)
        .execute(db)
        .await?;

    Ok(result.rows_affected())
}

pub async fn update_schedule(
    db: &PgPool,id: Uuid,activity_id: Uuid, day_of_week: i16,
    start_time: NaiveTime, end_time: NaiveTime
) -> Result<u64, sqlx::Error> {
    let result = sqlx::query(
        "UPDATE schedule
         SET start_time = $4, end_time = $5
          WHERE id = $1
        AND activity_id = $2
         AND day_of_week = $3 "
    )
        .bind(id)
        .bind(activity_id)
        .bind(day_of_week)
        .bind(start_time)
        .bind(end_time)
        .execute(db)
        .await?;

    Ok(result.rows_affected())
}
pub async fn has_schedule_conflict(
    db: &PgPool,
    id: Uuid,
    activity_id: Uuid,
    day_of_week: i16,
    start_time: NaiveTime,
    end_time: NaiveTime,
) -> Result<bool, sqlx::Error> {
    println!("ENTERING has_schedule_conflict");
    let conflict = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS (
            SELECT 1
            FROM schedule
            WHERE activity_id = $1
            AND day_of_week = $2
            AND active = true
            AND id != $3
            AND start_time < $5
            AND end_time > $4
        )"
    )
        .bind(activity_id)
        .bind(day_of_week)
        .bind(id)
        .bind(start_time)
        .bind(end_time)
        .fetch_one(db)
        .await?;
    println!("CONFLICT RESULT: {}", conflict);
    Ok(conflict)
}
