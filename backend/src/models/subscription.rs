use serde::{Deserialize, Serialize};
use chrono::{DateTime, NaiveDate, Utc};
use sqlx::FromRow;
use uuid::Uuid;

/// The status for a subscription, if you think about more status, please contact Lucas
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "subscription_status", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum SubscriptionStatus {
    PendingActivation,
    Active,
    Ended
}

#[derive(Debug, Serialize, FromRow)]
pub struct Subscription {
    pub id: Uuid,
    pub user_id: Uuid,
    pub formula_id: Uuid,
    /// Needed to know which subscription is for which activity (AquaBike, AquaPower or AquaGym)
    pub activity_id: Uuid,
    /// The price paid will be in cents because it's easier to stock the value and compatible with stripe.
    pub price_paid_cents: i32,
    /// For the 420€ annual plan; No sessions noted, we took it like it was unlimited; none = unlimited.
    pub remaining_sessions: Option<i32>,
    pub start_date: Option<NaiveDate>,
    pub end_date: Option<NaiveDate>,
    pub status: SubscriptionStatus,
    /// Maybe will not keep it, but may be useful to know when the subscription is created in some specific case
    pub created_at: DateTime<Utc>,
}

/// A subscription with the names the front displays (activity and formula).
#[derive(Debug, Serialize, FromRow)]
pub struct SubscriptionDetails {
    #[sqlx(flatten)]
    #[serde(flatten)]
    pub subscription: Subscription,
    pub activity_name: String,
    pub formula_description: String,
}

impl Subscription {
    /// To know if it's expired or not
    pub fn is_expired_on(&self, date: NaiveDate) -> bool {
        self.end_date.is_some_and(|end| date > end)
    }

    /// When not an unlimited, help to know if there is still sessions left.
    pub fn all_sessions_used(&self) -> bool {
        self.remaining_sessions == Some(0)
    }

    /// This method will be useful for the C part UC06, if you need help, contact Lucas
    pub fn is_usable_on(&self, date: NaiveDate) -> bool {
        self.status == SubscriptionStatus::Active &&
            self.start_date.is_some_and(|start| date >= start) &&
            !self.is_expired_on(date) &&
            !self.all_sessions_used()
    }

    pub fn can_be_extended(&self) -> bool {
        self.status == SubscriptionStatus::Active
    }

    /// using i64 and not i32 because Chrono use i64 and I don't want to convert to i32
    pub fn remaining_days_on(&self, date: NaiveDate) -> Option<i64> {
        self.end_date.map(|end| (end - date).num_days())
    }
}