use serde::Deserialize;
use uuid::Uuid;

/// Will be used for something like requesting the right formula at the right time
#[derive(Debug, Deserialize)]
pub struct PurchaseSubscriptionRequest {
    pub formula_id: Uuid,
}

/// Body of PATCH /subscriptions/:id/extend (UC22)
/// Note to the later me, you'll need it for the extended subscription.
/// In the presentation Client talked about weeks, but days feel more natural
#[derive(Debug, Deserialize)]
pub struct ExtendSubscriptionRequest {
    pub days: i32,
}

/// Body of POST /subscriptions/desk (UC15): a student or an admin sells a subscription paid in cash.
#[derive(Debug, Deserialize)]
pub struct DeskSaleRequest {
    pub user_id: Uuid,
    pub formula_id: Uuid,
}

impl ExtendSubscriptionRequest {

    /// This method is used to valid if you can extend
    /// or not for a certain amount of time
    /// (upper limit 365 days, need to ask client about it)
    pub fn is_valid(&self) -> bool {
        self.days > 0 && self.days <= 365
    }
}