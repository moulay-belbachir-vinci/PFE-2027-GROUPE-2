use serde::Deserialize;
use uuid::Uuid;

/// Body de `POST /reservations` : le client connecté réserve une séance pour lui-même.
#[derive(Deserialize)]
pub struct ReservationRequest {
    pub session_id: Uuid,
    /// true = utiliser un crédit d'abonnement (UC06), false = paiement à l'unité (UC04)
    pub with_subscription: bool,
}
