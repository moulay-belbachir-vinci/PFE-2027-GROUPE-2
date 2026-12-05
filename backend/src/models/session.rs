use chrono::{NaiveDate, NaiveDateTime};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;
#[derive(Serialize, Deserialize)]
pub enum SessionStatus {
    Planned,
    Canceled,
    Finished,

}
#[derive(Serialize, Deserialize, FromRow)]
pub struct Session {
    pub id: Uuid,
    pub schedule_id: Uuid,
    pub activity_id: Uuid,
    pub activity_name: String,
    pub start_datetime: NaiveDateTime,
    pub end_datetime: NaiveDateTime,
    pub capacity: i32,
    pub status: String

}