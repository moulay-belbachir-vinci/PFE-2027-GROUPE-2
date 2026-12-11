use serde::Deserialize;

use crate::models::subscription_deferral::DeferralDecision;

/// Body de `PATCH /subscription-deferrals/:id` : `{ "status": "APPROVED" }` ou `{ "status": "REJECTED" }`.
#[derive(Debug, Deserialize)]
pub struct ReviewDeferralRequest {
    pub status: DeferralDecision,
}
