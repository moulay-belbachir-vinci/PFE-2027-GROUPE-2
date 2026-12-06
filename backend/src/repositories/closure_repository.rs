use sqlx::PgPool;
use crate::models::closure::Closure;

pub async fn get_all_closure(db: &PgPool) -> Result<Vec<Closure>, sqlx::Error> {
    let closures = sqlx::query_as::<_, Closure>(
        "SELECT id, start_date, end_date
         FROM closure"
    )
        .fetch_all(db)
        .await?;

    Ok(closures)
}