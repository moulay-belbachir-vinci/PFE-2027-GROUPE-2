use chrono::NaiveDateTime;
use uuid::Uuid;
pub enum SessionStatus {
    Planned,
    Canceled,
    Finished,
}
pub struct Session {
    pub id: Uuid,
    pub schedule_id: Uuid,
    pub start_datetime: NaiveDateTime,
    pub end_datetime: NaiveDateTime,
    pub capacity: u32,
    pub status: SessionStatus

}

