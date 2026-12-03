use serde::Serialize;
use uuid::Uuid;

use crate::models::role::Role;

/// Réponse de `GET /auth/me` : l'utilisateur connecté.
#[derive(Serialize)]
pub struct MeResponse {
    pub id: Uuid,
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    pub role: Role,
}
