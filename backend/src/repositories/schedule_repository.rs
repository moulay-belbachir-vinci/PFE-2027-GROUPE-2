use sqlx::PgPool;
use uuid::Uuid;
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
        ORDER BY a.name, s.day_of_week, s.start_time"
    )
        .bind(id_activity)
        .fetch_all(db)
        .await?;

    Ok(schedules)
}