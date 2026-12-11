use chrono::{DateTime, NaiveDateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

/// Valeurs possibles de la colonne `medical_certificate.status`.
pub const STATUS_PENDING: &str = "PENDING";
pub const STATUS_ACCEPTED: &str = "ACCEPTED";
pub const STATUS_REJECTED: &str = "REJECTED";

/// Un certificat médical, avec ce que l'admin a besoin de voir pour le vérifier :
/// qui l'a déposé et pour quelle séance.
#[derive(Debug, Serialize, FromRow)]
pub struct MedicalCertificate {
    pub id: Uuid,
    pub reservation_id: Uuid,
    pub user_id: Uuid,
    pub file_name: String,
    pub content_type: String,
    pub size_bytes: i64,
    pub status: String,
    pub reviewed_by: Option<Uuid>,
    pub reviewed_at: Option<DateTime<Utc>>,
    pub created_at: DateTime<Utc>,
    // --- infos du client (table users) ---
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    // --- infos de la séance (tables session / activity) ---
    pub session_id: Uuid,
    pub activity_name: String,
    pub start_datetime: NaiveDateTime,
    pub end_datetime: NaiveDateTime,
    /// Clé de l'objet dans le bucket : interne, jamais renvoyée au client.
    #[serde(skip)]
    pub file_key: String,
    /// L'abonnement débité par la réservation (pour reprendre le crédit si le certificat est refusé).
    #[serde(skip)]
    pub subscription_id: Option<Uuid>,
}

/// Statut d'un certificat, tel qu'on le reçoit dans l'URL (`GET /certificates?status=PENDING`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "UPPERCASE")]
pub enum CertificateStatus {
    Pending,
    Accepted,
    Rejected,
}

impl CertificateStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            CertificateStatus::Pending => STATUS_PENDING,
            CertificateStatus::Accepted => STATUS_ACCEPTED,
            CertificateStatus::Rejected => STATUS_REJECTED,
        }
    }
}

/// Décision de l'admin sur un certificat (`PATCH /certificates/:id`).
/// `PENDING` n'en fait pas partie : `{ "status": "PENDING" }` est refusé à la lecture (422).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "UPPERCASE")]
pub enum ReviewDecision {
    Accepted,
    Rejected,
}
