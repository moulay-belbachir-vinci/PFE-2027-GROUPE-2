use chrono::NaiveDateTime;
use sqlx::PgPool;
use uuid::Uuid;

use crate::models::reservation::{Participant, Reservation, SessionInfo, STATUS_CANCELED, STATUS_CONFIRMED};

/// SELECT commun à toutes les lectures de réservations (réservation + infos de sa séance).
const SELECT_RESERVATION: &str = "SELECT
        r.id,
        r.user_id,
        r.session_id,
        r.with_subscription,
        r.subscription_id,
        r.status,
        r.created_at,
        a.name AS activity_name,
        se.start_datetime,
        se.end_datetime
    FROM reservation r
    JOIN session se ON se.id = r.session_id
    JOIN schedule sc ON sc.id = se.schedule_id
    JOIN activity a ON a.id = sc.activity_id";

/// Date et heure actuelles en Belgique.
/// Les séances sont stockées en heure belge (sans fuseau) : on demande l'heure à PostgreSQL
/// pour comparer avec la même horloge, peu importe le fuseau de la machine du backend.
pub async fn now_in_belgium(db: &PgPool) -> Result<NaiveDateTime, sqlx::Error> {
    sqlx::query_scalar::<_, NaiveDateTime>("SELECT (now() AT TIME ZONE 'Europe/Brussels')")
        .fetch_one(db)
        .await
}

/// Une séance + son nombre de réservations confirmées. `None` si la séance n'existe pas.
pub async fn find_session(db: &PgPool, session_id: Uuid) -> Result<Option<SessionInfo>, sqlx::Error> {
    sqlx::query_as::<_, SessionInfo>(
        "SELECT
            se.id,
            se.start_datetime,
            se.capacity,
            se.status,
            (SELECT COUNT(*) FROM reservation r
              WHERE r.session_id = se.id AND r.status = $2) AS reserved_count
        FROM session se
        WHERE se.id = $1"
    )
        .bind(session_id)
        .bind(STATUS_CONFIRMED)
        .fetch_optional(db)
        .await
}

pub async fn find_by_id(db: &PgPool, id: Uuid) -> Result<Option<Reservation>, sqlx::Error> {
    let sql = format!("{SELECT_RESERVATION} WHERE r.id = $1");

    sqlx::query_as::<_, Reservation>(&sql)
        .bind(id)
        .fetch_optional(db)
        .await
}

/// Toutes les réservations d'un utilisateur (confirmées et annulées), par date de séance.
pub async fn find_by_user(db: &PgPool, user_id: Uuid) -> Result<Vec<Reservation>, sqlx::Error> {
    let sql = format!("{SELECT_RESERVATION} WHERE r.user_id = $1 ORDER BY se.start_datetime");

    sqlx::query_as::<_, Reservation>(&sql)
        .bind(user_id)
        .fetch_all(db)
        .await
}

/// Les réservations confirmées d'une séance.
pub async fn find_confirmed_by_session(
    db: &PgPool,
    session_id: Uuid,
) -> Result<Vec<Reservation>, sqlx::Error> {
    let sql = format!("{SELECT_RESERVATION} WHERE r.session_id = $1 AND r.status = $2");

    sqlx::query_as::<_, Reservation>(&sql)
        .bind(session_id)
        .bind(STATUS_CONFIRMED)
        .fetch_all(db)
        .await
}

/// Les inscrits d'une séance (réservations confirmées), avec leur nom, par ordre alphabétique.
pub async fn find_participants(db: &PgPool, session_id: Uuid) -> Result<Vec<Participant>, sqlx::Error> {
    sqlx::query_as::<_, Participant>(
        "SELECT
            r.id AS reservation_id,
            u.id AS user_id,
            u.first_name,
            u.last_name,
            u.email,
            r.with_subscription,
            EXISTS (SELECT 1 FROM payment p WHERE p.reservation_id = r.id AND p.status = 'succeeded') AS paid
        FROM reservation r
        JOIN users u ON u.id = r.user_id
        WHERE r.session_id = $1 AND r.status = $2
        ORDER BY u.last_name, u.first_name"
    )
        .bind(session_id)
        .bind(STATUS_CONFIRMED)
        .fetch_all(db)
        .await
}

/// Vrai si l'utilisateur a déjà une réservation confirmée sur cette séance.
pub async fn exists_confirmed(db: &PgPool, user_id: Uuid, session_id: Uuid) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS (
            SELECT 1 FROM reservation
            WHERE user_id = $1 AND session_id = $2 AND status = $3
        )"
    )
        .bind(user_id)
        .bind(session_id)
        .bind(STATUS_CONFIRMED)
        .fetch_one(db)
        .await
}

/// Crée une réservation confirmée et renvoie son id.
/// `subscription_id` = l'abonnement qui paie la séance (None pour une réservation à l'unité).
pub async fn create(
    db: &PgPool,
    user_id: Uuid,
    session_id: Uuid,
    with_subscription: bool,
    subscription_id: Option<Uuid>,
) -> Result<Uuid, sqlx::Error> {
    sqlx::query_scalar::<_, Uuid>(
        "INSERT INTO reservation (user_id, session_id, with_subscription, subscription_id)
        VALUES ($1, $2, $3, $4)
        RETURNING id"
    )
        .bind(user_id)
        .bind(session_id)
        .bind(with_subscription)
        .bind(subscription_id)
        .fetch_one(db)
        .await
}

/// Annule une réservation (elle reste en base avec le statut CANCELED).
pub async fn cancel(db: &PgPool, id: Uuid) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE reservation SET status = $2 WHERE id = $1")
        .bind(id)
        .bind(STATUS_CANCELED)
        .execute(db)
        .await?;

    Ok(())
}

/// Annule une séance ET toutes ses réservations confirmées (UC20).
/// Les deux UPDATE sont dans une transaction : soit tout est fait, soit rien.
pub async fn cancel_session(db: &PgPool, session_id: Uuid) -> Result<(), sqlx::Error> {
    let mut tx = db.begin().await?;

    sqlx::query("UPDATE session SET status = 'CANCELED' WHERE id = $1")
        .bind(session_id)
        .execute(&mut *tx)
        .await?;

    sqlx::query("UPDATE reservation SET status = $2 WHERE session_id = $1 AND status = $3")
        .bind(session_id)
        .bind(STATUS_CANCELED)
        .bind(STATUS_CONFIRMED)
        .execute(&mut *tx)
        .await?;

    tx.commit().await?;

    Ok(())
}
