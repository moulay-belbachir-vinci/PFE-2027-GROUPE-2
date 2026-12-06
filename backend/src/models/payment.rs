use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

/// The status of the payment when it's done with stripe.
/// Also used when paid at the center but only Succeeded is used in this case.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "payment_status", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum PaymentStatus {
    Pending,
    Expired,
    Succeeded,
    // Refunded
    // Need to ask the client if a customer can be refunded
}

/// Payment type used to determine if a payment is done online or at the center.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "payment_type", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum PaymentType {
    Online,
    Cash,
    Transfer,
}

#[derive(Debug, Serialize, FromRow)]
pub struct Payment {
    pub id: Uuid,
    pub user_id: Uuid,

    // Exactly one of the two next ids is set: subscription_id for a subscription,
    // reservation_id for a one-shot session.
    /// None for a one-shot session.
    pub subscription_id: Option<Uuid>,
    /// None for a subscription.
    pub reservation_id: Option<Uuid>,
    pub amount_cents: i32,
    pub payment_type: PaymentType,
    pub status: PaymentStatus,

    /// When payment is done online with Stripe
    /// None if done at the center.
    pub stripe_session_id: Option<String>,
    /// When it's done at the center by a student or an admin, to know who did it.
    /// None if online with stripe.
    pub recorded_by: Option<Uuid>,

    /// When the money was actually received.
    /// None while the payment is pending or expired; always set once succeeded.
    /// For cash and transfers recorded at the center, it equals created_at.
    pub paid_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
}

impl Payment {

    /// Used to verify if the status is Succeeded
    /// Better than verifying the status manually
    pub fn is_paid(&self) -> bool {
        self.status == PaymentStatus::Succeeded
    }
}