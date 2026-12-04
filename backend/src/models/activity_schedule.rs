use serde::Serialize;

use super::schedule::Schedule;

use uuid::Uuid;
#[derive(Debug, Serialize)]
pub struct ActivitySchedule {
    pub activity_id: Uuid,
    pub activity_name: String,
    pub schedules: Vec<Schedule>,
}