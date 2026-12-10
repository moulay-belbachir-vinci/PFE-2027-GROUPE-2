use serde::Deserialize;

use crate::models::medical_certificate::ReviewDecision;

/// Body de `PATCH /certificates/:id` : `{ "status": "ACCEPTED" }` ou `{ "status": "REJECTED" }`.
#[derive(Debug, Deserialize)]
pub struct ReviewCertificateRequest {
    pub status: ReviewDecision,
}
