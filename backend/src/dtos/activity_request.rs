use serde::Deserialize;
use uuid::Uuid;

#[derive(Deserialize)]
pub struct ActivityRequest {
    pub activity_id: Uuid,
}