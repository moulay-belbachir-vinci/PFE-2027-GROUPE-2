use chrono::NaiveDate;
use serde::Deserialize;
use uuid::Uuid;

#[derive(Deserialize)]
pub struct ClosureRequest{
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub reason: String
}

