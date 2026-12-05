use chrono::NaiveDate;
use sqlx::FromRow;
use uuid::Uuid;

#[derive(FromRow)]
pub struct Closure {
    pub id: Uuid,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub raison: String

}