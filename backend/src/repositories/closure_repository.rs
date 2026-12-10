use chrono::{NaiveDate, NaiveTime};
use sqlx::PgPool;
use uuid::Uuid;
use crate::dtos::closure_request::ClosureRequest;
use crate::models::closure::Closure;

pub async fn get_all_closure(db: &PgPool) -> Result<Vec<Closure>, sqlx::Error> {
    let closures = sqlx::query_as::<_, Closure>(
        "SELECT id, start_date, end_date, reason, active
         FROM closure"
    )
        .fetch_all(db)
        .await?;

    Ok(closures)
}

pub async fn create_closure(db: &PgPool, start_date:NaiveDate, end_date:NaiveDate, reason: String) -> Result<u64, sqlx::Error>{
    let result = sqlx::query("INSERT INTO closure (start_date, end_date, reason) VALUES ($1,$2,$3)")
        .bind(start_date)
        .bind(end_date)
        .bind(reason)
        .execute(db)
        .await?;
    let rows = result.rows_affected();
    Ok(rows)
}

pub async fn disabled_closure(
    db: &PgPool,id: Uuid
) -> Result<u64, sqlx::Error> {
    let result = sqlx::query(
        "UPDATE closure
         SET active = false
          WHERE id = $1 "
    )
        .bind(id)
        .execute(db)
        .await?;

    Ok(result.rows_affected())
}

pub async fn update_closure(
    db: &PgPool,id: Uuid, start_date:NaiveDate, end_date:NaiveDate, reason: String
) -> Result<u64, sqlx::Error> {
    let result = sqlx::query(
        "UPDATE closure
         SET start_date = $2, end_date = $3,reason = $4
         WHERE id = $1"
    )
        .bind(id)
        .bind(start_date)
        .bind(end_date)
        .bind(reason)

        .execute(db)
        .await?;

    Ok(result.rows_affected())
}