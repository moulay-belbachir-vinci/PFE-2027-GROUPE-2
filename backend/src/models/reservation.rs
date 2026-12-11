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
    /// L'abonnement qui a payé la séance (None si elle est réservée à l'unité) :
    /// c'est à lui qu'on rend le crédit si la réservation est annulée.
    pub subscription_id: Option<Uuid>,
    pub status: String,
    pub created_at: DateTime<Utc>,
    // --- infos de la séance (viennent des tables session / activity) ---
    pub activity_name: String,
    pub start_datetime: NaiveDateTime,
    pub end_datetime: NaiveDateTime,
}

/// Un inscrit à une séance : sa réservation + son nom (liste vue par l'admin, UC19).
#[derive(Debug, Serialize, FromRow)]
pub struct Participant {
    pub reservation_id: Uuid,
    pub user_id: Uuid,
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub with_subscription: bool,
    /// true if this single session has been paid (cash or online)
    pub paid: bool,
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
