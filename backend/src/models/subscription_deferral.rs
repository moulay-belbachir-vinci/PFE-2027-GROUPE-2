use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

use crate::models::subscription::SubscriptionStatus;

/// Valeurs possibles de la colonne `subscription_deferral.status`.
pub const STATUS_PENDING: &str = "PENDING";
pub const STATUS_APPROVED: &str = "APPROVED";
pub const STATUS_REJECTED: &str = "REJECTED";

/// Une demande de report d'abonnement enrichie avec les infos client et abonnement.
#[derive(Debug, Clone, Serialize, FromRow)]
pub struct SubscriptionDeferral {
    pub id: Uuid,
    pub subscription_id: Uuid,
    pub user_id: Uuid,
    pub incapacity_start_date: NaiveDate,
    pub incapacity_end_date: NaiveDate,
    pub incapacity_days: i32,
    pub comment: Option<String>,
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
    // --- infos de l'abonnement (tables subscription / activity / formula) ---
    pub activity_name: String,
    pub formula_description: String,
    pub subscription_start_date: Option<NaiveDate>,
    pub subscription_end_date: Option<NaiveDate>,
    pub subscription_status: SubscriptionStatus,
    /// Clé de l'objet dans le bucket S3 : interne, jamais renvoyée dans l'API JSON.
    #[serde(skip)]
    pub file_key: String,
}

/// Statut filtrable via query string (`GET /subscription-deferrals?status=PENDING`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "UPPERCASE")]
pub enum DeferralStatus {
    Pending,
    Approved,
    Rejected,
}

impl DeferralStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            DeferralStatus::Pending => STATUS_PENDING,
            DeferralStatus::Approved => STATUS_APPROVED,
            DeferralStatus::Rejected => STATUS_REJECTED,
        }
    }
}

/// Décision de l'admin sur une demande (`PATCH /subscription-deferrals/:id`).
/// `PENDING` est volontairement exclu : repasser en attente est refusé (422).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "UPPERCASE")]
pub enum DeferralDecision {
    Approved,
    Rejected,
}
