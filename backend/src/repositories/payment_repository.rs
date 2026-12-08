use chrono::{DateTime, Utc};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

use crate::models::payment::{Payment, PaymentStatus, PaymentType};

/// The columns of the `Payment` struct, reused by every query of this file.
const PAYMENT_COLUMNS: &str = "id, user_id, subscription_id, reservation_id, amount_cents, \
    payment_type, status, stripe_session_id, recorded_by, paid_at, created_at";

/// Everything needed to create a payment (`created_at` is filled by the database).
#[derive(Debug, Clone)]
pub struct NewPayment {
    pub id: Uuid,
    pub user_id: Uuid,
    pub subscription_id: Option<Uuid>,
    pub reservation_id: Option<Uuid>,
    pub amount_cents: i32,
    pub payment_type: PaymentType,
    pub status: PaymentStatus,
    pub stripe_session_id: Option<String>,
    pub recorded_by: Option<Uuid>,
    pub paid_at: Option<DateTime<Utc>>,
}

/// Creates a payment. Takes a connection so it can run in the same transaction
/// as the creation of the subscription.
pub async fn create_payment(
    conn: &mut PgConnection,
    payment: NewPayment,
) -> Result<Payment, sqlx::Error> {
    let sql = format!(
        "INSERT INTO payment (id, user_id, subscription_id, reservation_id, amount_cents,
                              payment_type, status, stripe_session_id, recorded_by, paid_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING {PAYMENT_COLUMNS}"
    );

    sqlx::query_as::<_, Payment>(&sql)
        .bind(payment.id)
        .bind(payment.user_id)
        .bind(payment.subscription_id)
        .bind(payment.reservation_id)
        .bind(payment.amount_cents)
        .bind(payment.payment_type)
        .bind(payment.status)
        .bind(payment.stripe_session_id)
        .bind(payment.recorded_by)
        .bind(payment.paid_at)
        .fetch_one(conn)
        .await
}

pub async fn exists_by_stripe_session_id(
    db: &PgPool,
    stripe_session_id: &str,
) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS (SELECT 1 FROM payment WHERE stripe_session_id = $1)",
    )
    .bind(stripe_session_id)
    .fetch_one(db)
    .await
}
