use chrono::{DateTime, NaiveDateTime, Utc};
use serde::Serialize;
use sqlx::FromRow;
use uuid::Uuid;

/// Valeurs possibles de la colonne `reservation.status`.
pub const STATUS_CONFIRMED: &str = "CONFIRMED";
pub const STATUS_CANCELED: &str = "CANCELED";

/// Une réservation, avec quelques infos de sa séance (pratique pour l'affichage).
#[derive(Debug, Serialize, FromRow)]
pub struct Reservation {
    pub id: Uuid,
    pub user_id: Uuid,
    pub session_id: Uuid,
    pub with_subscription: bool,
    pub status: String,
    pub created_at: DateTime<Utc>,
    // --- infos de la séance (viennent des tables session / activity) ---
    pub activity_name: String,
    pub start_datetime: NaiveDateTime,
    pub end_datetime: NaiveDateTime,
}

/// Ce que la couche réservation a besoin de savoir sur une séance.
#[derive(Debug, FromRow)]
pub struct SessionInfo {
    pub id: Uuid,
    pub start_datetime: NaiveDateTime,
    pub capacity: i32,
    pub status: String,
    /// Nombre de réservations confirmées sur cette séance.
    pub reserved_count: i64,
}

impl SessionInfo {
    /// Vrai s'il ne reste plus de place.
    pub fn is_full(&self) -> bool {
        self.reserved_count >= self.capacity as i64
    }
}
