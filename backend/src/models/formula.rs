use serde::Serialize;
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Serialize, FromRow)]
pub struct Formula {
    pub id: Uuid,
    pub activity_id: Uuid,
    pub description: String,
    pub session_count: Option<i32>,
    pub price_cents: i32,
    pub active: bool,
}