use chrono::NaiveDate;
use serde::Deserialize;
use uuid::Uuid;
#[derive(Deserialize)]
pub struct SessionRequest{
    pub activity_id: Uuid,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub capacity: i32
}