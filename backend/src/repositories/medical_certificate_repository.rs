use sqlx::PgPool;
use uuid::Uuid;

use crate::models::medical_certificate::{MedicalCertificate, STATUS_ACCEPTED, STATUS_PENDING, STATUS_REJECTED};
use crate::models::reservation::{STATUS_CANCELED, STATUS_CONFIRMED};

/// SELECT commun à toutes les lectures (certificat + client + séance).
const SELECT_CERTIFICATE: &str = "SELECT
        mc.id,
        mc.reservation_id,
        mc.user_id,
        mc.file_name,
        mc.content_type,
        mc.size_bytes,
        mc.status,
        mc.reviewed_by,
        mc.reviewed_at,
        mc.created_at,
        u.first_name,
        u.last_name,
        u.email,
        se.id AS session_id,
        a.name AS activity_name,
        se.start_datetime,
        se.end_datetime,
        mc.file_key,
        r.subscription_id
    FROM medical_certificate mc
    JOIN users u ON u.id = mc.user_id
    JOIN reservation r ON r.id = mc.reservation_id
    JOIN session se ON se.id = r.session_id
    JOIN schedule sc ON sc.id = se.schedule_id
    JOIN activity a ON a.id = sc.activity_id";

/// Un certificat à enregistrer (le fichier est déjà dans le bucket).
pub struct NewCertificate<'a> {
    pub id: Uuid,
    pub reservation_id: Uuid,
    pub user_id: Uuid,
    pub file_key: &'a str,
    pub file_name: &'a str,
    pub content_type: &'a str,
    pub size_bytes: i64,
}

/// Résultat d'un dépôt.
pub enum CreateOutcome {
    Created,
    /// La réservation n'est plus confirmée (annulée entre-temps).
    ReservationNotConfirmed,
    /// Un certificat existe déjà pour cette réservation.
    AlreadyExists,
}

/// Enregistre le certificat ET annule la réservation, dans une seule transaction :
/// soit les deux sont faits, soit aucun.
pub async fn create_and_cancel_reservation(
    db: &PgPool,
    certificate: &NewCertificate<'_>,
) -> Result<CreateOutcome, sqlx::Error> {
    let mut tx = db.begin().await?;

    let inserted = sqlx::query(
        "INSERT INTO medical_certificate
            (id, reservation_id, user_id, file_key, file_name, content_type, size_bytes)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (reservation_id) DO NOTHING",
    )
    .bind(certificate.id)
    .bind(certificate.reservation_id)
    .bind(certificate.user_id)
    .bind(certificate.file_key)
    .bind(certificate.file_name)
    .bind(certificate.content_type)
    .bind(certificate.size_bytes)
    .execute(&mut *tx)
    .await?;

    if inserted.rows_affected() == 0 {
        return Ok(CreateOutcome::AlreadyExists); // tx annulée en sortant (drop = rollback)
    }

    let canceled = sqlx::query("UPDATE reservation SET status = $2 WHERE id = $1 AND status = $3")
        .bind(certificate.reservation_id)
        .bind(STATUS_CANCELED)
        .bind(STATUS_CONFIRMED)
        .execute(&mut *tx)
        .await?;

    if canceled.rows_affected() == 0 {
        return Ok(CreateOutcome::ReservationNotConfirmed);
    }

    tx.commit().await?;
    Ok(CreateOutcome::Created)
}

/// Vrai si un certificat existe déjà pour cette réservation.
pub async fn exists_for_reservation(db: &PgPool, reservation_id: Uuid) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar::<_, bool>("SELECT EXISTS (SELECT 1 FROM medical_certificate WHERE reservation_id = $1)")
        .bind(reservation_id)
        .fetch_one(db)
        .await
}

pub async fn find_by_id(db: &PgPool, id: Uuid) -> Result<Option<MedicalCertificate>, sqlx::Error> {
    let sql = format!("{SELECT_CERTIFICATE} WHERE mc.id = $1");

    sqlx::query_as::<_, MedicalCertificate>(&sql)
        .bind(id)
        .fetch_optional(db)
        .await
}

/// Tous les certificats (ou seulement ceux d'un statut), les plus récents d'abord.
pub async fn find_all(db: &PgPool, status: Option<&str>) -> Result<Vec<MedicalCertificate>, sqlx::Error> {
    let sql = format!(
        "{SELECT_CERTIFICATE} WHERE ($1::VARCHAR IS NULL OR mc.status = $1) ORDER BY mc.created_at DESC"
    );

    sqlx::query_as::<_, MedicalCertificate>(&sql)
        .bind(status)
        .fetch_all(db)
        .await
}

/// L'admin accepte le certificat : seul le statut change.
/// Renvoie false si le certificat n'était plus en attente.
pub async fn accept(db: &PgPool, id: Uuid, reviewer_id: Uuid) -> Result<bool, sqlx::Error> {
    let updated = sqlx::query(
        "UPDATE medical_certificate
         SET status = $2, reviewed_by = $3, reviewed_at = now()
         WHERE id = $1 AND status = $4",
    )
    .bind(id)
    .bind(STATUS_ACCEPTED)
    .bind(reviewer_id)
    .bind(STATUS_PENDING)
    .execute(db)
    .await?;

    Ok(updated.rows_affected() == 1)
}

/// Résultat d'un refus.
pub enum RejectOutcome {
    Rejected,
    /// Le certificat n'était plus en attente.
    NotPending,
    /// La réservation ne peut pas être rétablie (le client a réservé à nouveau la même séance).
    ReservationConflict,
}

/// L'admin refuse le certificat : on défait ce que le dépôt avait fait, dans une transaction.
/// - la réservation redevient CONFIRMED (le client est compté comme absent, pas excusé) ;
/// - le crédit rendu au dépôt est repris sur l'abonnement (le même, ou l'abonnement actif
///   de la même activité s'il a été renouvelé entre-temps : même règle que le remboursement).
pub async fn reject(
    db: &PgPool,
    certificate: &MedicalCertificate,
    reviewer_id: Uuid,
) -> Result<RejectOutcome, sqlx::Error> {
    let mut tx = db.begin().await?;

    let updated = sqlx::query(
        "UPDATE medical_certificate
         SET status = $2, reviewed_by = $3, reviewed_at = now()
         WHERE id = $1 AND status = $4",
    )
    .bind(certificate.id)
    .bind(STATUS_REJECTED)
    .bind(reviewer_id)
    .bind(STATUS_PENDING)
    .execute(&mut *tx)
    .await?;

    if updated.rows_affected() == 0 {
        return Ok(RejectOutcome::NotPending);
    }

    let restored = sqlx::query("UPDATE reservation SET status = $2 WHERE id = $1 AND status = $3")
        .bind(certificate.reservation_id)
        .bind(STATUS_CONFIRMED)
        .bind(STATUS_CANCELED)
        .execute(&mut *tx)
        .await;

    match restored {
        Ok(_) => {}
        // index unique "une réservation confirmée par séance" : le client a déjà réservé à nouveau
        Err(sqlx::Error::Database(error)) if error.is_unique_violation() => {
            return Ok(RejectOutcome::ReservationConflict);
        }
        Err(error) => return Err(error),
    }

    if let Some(subscription_id) = certificate.subscription_id {
        // Pas d'erreur s'il ne reste plus de crédit : on ne peut pas descendre sous 0.
        sqlx::query(
            "UPDATE subscription
             SET remaining_sessions = remaining_sessions - 1
             WHERE id = COALESCE(
                 (SELECT id FROM subscription WHERE id = $1 AND status = 'active'),
                 (SELECT current.id
                  FROM subscription used
                  JOIN subscription current
                    ON current.user_id = used.user_id
                   AND current.activity_id = used.activity_id
                   AND current.status = 'active'
                  WHERE used.id = $1)
             )
             AND (remaining_sessions IS NULL OR remaining_sessions > 0)",
        )
        .bind(subscription_id)
        .execute(&mut *tx)
        .await?;
    }

    tx.commit().await?;
    Ok(RejectOutcome::Rejected)
}
