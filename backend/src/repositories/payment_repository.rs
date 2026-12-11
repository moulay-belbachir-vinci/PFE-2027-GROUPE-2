use chrono::{DateTime, Utc};
use sqlx::{FromRow, PgConnection, PgPool};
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

/// The struct needed to create a single session pay check
#[derive(Debug, FromRow)]
pub struct SingleSessionToPay {
    pub user_id: Uuid,
    pub status: String,
    pub with_subscription: bool,
    pub price_cents: Option<i32>,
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

/// Try to find if a payment exist by the stripe id (id from the current pay session)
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

/// Reads the reservation and the single-session price of its activity.
/// FOR UPDATE locks the reservation until the end of the transaction:
/// two clicks on "cash" at the same time can't both create a payment.
pub async fn find_single_session_to_pay(
    conn: &mut PgConnection,
    reservation_id: Uuid,
) -> Result<Option<SingleSessionToPay>, sqlx::Error> {
    sqlx::query_as::<_, SingleSessionToPay>(
        "SELECT r.user_id, r.status, r.with_subscription, a.single_session_price_cents AS price_cents
         FROM reservation r
         JOIN session se ON se.id = r.session_id
         JOIN schedule sc ON sc.id = se.schedule_id
         JOIN activity a ON a.id = sc.activity_id
         WHERE r.id = $1
         FOR UPDATE OF r",
    )
        .bind(reservation_id)
        .fetch_optional(conn)
        .await
}

/// True if this reservation has already been paid.
pub async fn is_reservation_paid(conn: &mut PgConnection, reservation_id: Uuid) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS (SELECT 1 FROM payment WHERE reservation_id = $1 AND status = 'succeeded')",
    )
        .bind(reservation_id)
        .fetch_one(conn)
        .await
}

/// The single-session price of the activity of a session (None: session unknown or no single-session price).
pub async fn find_single_session_price(db: &PgPool, session_id: Uuid) -> Result<Option<i32>, sqlx::Error> {
    sqlx::query_scalar::<_, Option<i32>>(
        "SELECT a.single_session_price_cents
         FROM session se
         JOIN schedule sc ON sc.id = se.schedule_id
         JOIN activity a ON a.id = sc.activity_id
         WHERE se.id = $1",
    )
    .bind(session_id)
    .fetch_optional(db)
    .await
    .map(Option::flatten)
}
