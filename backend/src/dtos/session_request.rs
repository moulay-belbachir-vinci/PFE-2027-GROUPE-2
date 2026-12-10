use chrono::NaiveDate;
use serde::Deserialize;
use uuid::Uuid;
#[derive(Deserialize)]
pub struct SessionRequest{
    pub activity_id: Vec<Uuid>,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate
}