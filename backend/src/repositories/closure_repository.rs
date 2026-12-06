use chrono::NaiveDate;
use sqlx::PgPool;
use crate::dtos::closure_request::ClosureRequest;
use crate::models::closure::Closure;

pub async fn get_all_closure(db: &PgPool) -> Result<Vec<Closure>, sqlx::Error> {
    let closures = sqlx::query_as::<_, Closure>(
        "SELECT id, start_date, end_date, reason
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