use chrono::NaiveDate;
use uuid::Uuid;

pub struct SessionRequest{
    pub activity_id: Uuid,
    pub start_datetime: NaiveDate,
    pub end_datetime: NaiveDate,
    pub capacity: u32
}