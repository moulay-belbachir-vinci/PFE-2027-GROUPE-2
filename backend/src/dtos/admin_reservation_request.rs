use serde::Deserialize;
use uuid::Uuid;

/// Body de `POST /reservations/admin` : l'admin inscrit un client à une séance (UC18).
#[derive(Deserialize)]
pub struct AdminReservationRequest {
    pub user_id: Uuid,
    pub session_id: Uuid,
    /// true = décompter un crédit d'abonnement du client
    pub with_subscription: bool,
}
