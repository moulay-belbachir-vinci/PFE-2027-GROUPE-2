use chrono::NaiveDate;
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

use crate::models::subscription::{Subscription, SubscriptionDetails, SubscriptionStatus};

/// a const used because there is too much redundancy
const SUBSCRIPTION_COLUMNS: &str = "id, user_id, formula_id, activity_id, price_paid_cents, \
    remaining_sessions, start_date, end_date, status, created_at";

/// The struct for a new subscription
#[derive(Debug, Clone)]
pub struct NewSubscription {
    pub id: Uuid,
    pub user_id: Uuid,
    pub formula_id: Uuid,
    pub status: SubscriptionStatus,
    pub start_date: Option<NaiveDate>,
}

/// The method to find a subscription by his id
pub async fn find_by_id(db: &PgPool, id: Uuid) -> Result<Option<Subscription>, sqlx::Error> {
    let sql = format!("SELECT {SUBSCRIPTION_COLUMNS} FROM subscription WHERE id = $1");

    sqlx::query_as::<_, Subscription>(&sql)
        .bind(id)
        .fetch_optional(db)
        .await
}

/// A method to find the active subscription for a client based on the activity
pub async fn find_active_by_user_and_activity(
    db: &PgPool,
    user_id: Uuid,
    activity_id: Uuid,
) -> Result<Option<Subscription>, sqlx::Error> {
    let sql = format!(
        "SELECT {SUBSCRIPTION_COLUMNS} FROM subscription \
         WHERE user_id = $1 AND activity_id = $2 AND status = 'active'"
    );

    sqlx::query_as::<_, Subscription>(&sql)
        .bind(user_id)
        .bind(activity_id)
        .fetch_optional(db)
        .await
}

/// This method will create a new subscription
pub async fn create_subscription(
    conn: &mut PgConnection,
    subscription: NewSubscription,
) -> Result<Option<Subscription>, sqlx::Error> {
    let sql = format!(
        "INSERT INTO subscription (id, user_id, formula_id, activity_id, price_paid_cents,
                                   remaining_sessions, validity, status, start_date, end_date)
         SELECT $1, $2, f.id, f.activity_id, f.price_cents,
                f.session_count, f.validity, $4, $5, ($5 + f.validity - INTERVAL '1 day')::date
         FROM formula f
         WHERE f.id = $3 AND f.active = TRUE
         RETURNING {SUBSCRIPTION_COLUMNS}"
    );

    sqlx::query_as::<_, Subscription>(&sql)
        .bind(subscription.id)
        .bind(subscription.user_id)
        .bind(subscription.formula_id)
        .bind(subscription.status)
        .bind(subscription.start_date)
        .fetch_optional(conn)
        .await
}

/// Prolonge un abonnement actif de `days` jours dans une connexion/transaction existante.
pub async fn extend_subscription_in(
    conn: &mut PgConnection,
    id: Uuid,
    days: i32,
) -> Result<Option<Subscription>, sqlx::Error> {
    let sql = format!(
        "UPDATE subscription
         SET end_date = end_date + $2
         WHERE id = $1 AND status = 'active'
         RETURNING {SUBSCRIPTION_COLUMNS}"
    );

    sqlx::query_as::<_, Subscription>(&sql)
        .bind(id)
        .bind(days)
        .fetch_optional(conn)
        .await
}

/// This method will update the subscription with the extended period
pub async fn extend_subscription(
    db: &PgPool,
    id: Uuid,
    days: i32,
) -> Result<Option<Subscription>, sqlx::Error> {
    let mut conn = db.acquire().await?;
    extend_subscription_in(&mut conn, id, days).await
}

const SELECT_SUBSCRIPTION_DETAILS: &str = "SELECT s.id, s.user_id, s.formula_id, s.activity_id, s.price_paid_cents,
                s.remaining_sessions, s.start_date, s.end_date, s.status, s.created_at,
                a.name AS activity_name, f.description AS formula_description
         FROM subscription s
         JOIN activity a ON a.id = s.activity_id
         JOIN formula f ON f.id = s.formula_id";

/// Trouve un abonnement enrichi (activité + formule) par son id.
pub async fn find_details_by_id(
    db: &PgPool,
    id: Uuid,
) -> Result<Option<SubscriptionDetails>, sqlx::Error> {
    let sql = format!("{SELECT_SUBSCRIPTION_DETAILS} WHERE s.id = $1");
    sqlx::query_as::<_, SubscriptionDetails>(&sql)
        .bind(id)
        .fetch_optional(db)
        .await
}

/// Find all subscription by a user detail (id)
pub async fn find_by_user(db: &PgPool, user_id: Uuid) -> Result<Vec<SubscriptionDetails>, sqlx::Error> {
    let sql = format!("{SELECT_SUBSCRIPTION_DETAILS} WHERE s.user_id = $1 ORDER BY s.created_at DESC");
    sqlx::query_as::<_, SubscriptionDetails>(&sql)
        .bind(user_id)
        .fetch_all(db)
        .await
}

pub async fn has_pending_by_user_and_activity(
    db: &PgPool,
    user_id: Uuid,
    activity_id: Uuid,
) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS (SELECT 1 FROM subscription
         WHERE user_id = $1 AND activity_id = $2 AND status = 'pending_activation')",
    )
    .bind(user_id)
    .bind(activity_id)
    .fetch_one(db)
    .await
}

/// Uses one session of the client's subscription valid  for this session (right activity, right dates).
pub async fn consume_session(
    db: &PgPool,
    user_id: Uuid,
    session_id: Uuid,
) -> Result<Option<Uuid>, sqlx::Error> {
    sqlx::query_scalar::<_, Uuid>(
        "UPDATE subscription s
         SET remaining_sessions = s.remaining_sessions - 1
         WHERE s.id = (
             SELECT sub.id
             FROM subscription sub
             JOIN schedule sc ON sc.activity_id = sub.activity_id
             JOIN session se ON se.schedule_id = sc.id
             WHERE se.id = $2
               AND sub.user_id = $1
               AND sub.status = 'active'
               AND se.start_datetime::date BETWEEN sub.start_date AND sub.end_date
               AND sub.remaining_sessions > 0
             LIMIT 1
         )
         AND s.remaining_sessions > 0
         RETURNING s.id",
    )
    .bind(user_id)
    .bind(session_id)
    .fetch_optional(db)
    .await
}

/// Gives back one session to a subscription (after a cancellation).
/// If the late subscription has ended (was the last credit or the end date had come
/// The credit will be refunded onto the new subscription for the same activity
pub async fn refund_session(db: &PgPool, subscription_id: Uuid) -> Result<(), sqlx::Error> {
    sqlx::query(
        "UPDATE subscription
         SET remaining_sessions = remaining_sessions + 1
         WHERE id = COALESCE(
             (SELECT id FROM subscription WHERE id = $1 AND status = 'active'),
             (SELECT current.id
              FROM subscription used
              JOIN subscription current
                ON current.user_id = used.user_id
               AND current.activity_id = used.activity_id
               AND current.status = 'active'
              WHERE used.id = $1)
         )",
    )
    .bind(subscription_id)
    .execute(db)
    .await?;
    Ok(())
}

/// Read all comment in the code to understand it
pub async fn activate_pending_for_session(
    db: &PgPool,
    user_id: Uuid,
    session_id: Uuid,
    today: NaiveDate,
) -> Result<bool, sqlx::Error> {
    let mut tx = db.begin().await?;


    // First we find the activity for the booked session
    let activity_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT sc.activity_id FROM session se JOIN schedule sc ON sc.id = se.schedule_id WHERE se.id = $1",
    )
        .bind(session_id)
        .fetch_optional(&mut *tx)
        .await?;
    let Some(activity_id) = activity_id else { return Ok(false) };

    // Second we find the pending credit, locked so two simultaneous bookings can't both activate it.
    // if no pending credit: we stop there
    // The active subscription even if end date is passed or all credit is used is untouched
    // A job will do this part better (end the subscription)
    let pending_id = sqlx::query_scalar::<_, Uuid>(
        "SELECT id FROM subscription
         WHERE user_id = $1 AND activity_id = $2 AND status = 'pending_activation'
         FOR UPDATE",
    )
        .bind(user_id)
        .bind(activity_id)
        .fetch_optional(&mut *tx)
        .await?;
    let Some(pending_id) = pending_id else { return Ok(false) };

    // This part may end the subscription if no session left or date has passed
    // but only if there is a pending subscription and a client want to book a session
    // before the job do his job
    sqlx::query(
        "UPDATE subscription SET status = 'ended'
         WHERE user_id = $1 AND activity_id = $2 AND status = 'active'
           AND (remaining_sessions = 0 OR end_date < $3)",
    )
        .bind(user_id)
        .bind(activity_id)
        .bind(today)
        .execute(&mut *tx)
        .await?;

    // This case is a bit tricky and long to explain, may ask me personnaly
    let still_active = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS (SELECT 1 FROM subscription WHERE user_id = $1 AND activity_id = $2 AND status = 'active')",
    )
        .bind(user_id)
        .bind(activity_id)
        .fetch_one(&mut *tx)
        .await?;
    if still_active {
        return Ok(false);
    }

    // if all good, we make the pending subscription active
    sqlx::query(
        "UPDATE subscription
         SET status = 'active', start_date = $2, end_date = ($2 + validity - INTERVAL '1 day')::date
         WHERE id = $1",
    )
        .bind(pending_id)
        .bind(today)
        .execute(&mut *tx)
        .await?;

    tx.commit().await?;
    Ok(true)
}
