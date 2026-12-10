use chrono::NaiveTime;
use serde::Deserialize;
use uuid::Uuid;

#[derive(Deserialize)]
pub struct ScheduleUpdateRequest{
    pub id: Uuid,
    pub id_activity: Uuid,
    pub day_of_week: i16,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
}