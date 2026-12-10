use serde::Deserialize;
use uuid::Uuid;

/// Body of POST /formulas (admin): a new formula for an activity.
#[derive(Debug, Deserialize)]
pub struct CreateFormulaRequest {
    pub activity_id: Uuid,
    #[serde(flatten)]
    pub details: FormulaDetails,
}

/// Body of PUT /formulas/:id (admin), and the editable part of a new formula.
#[derive(Debug, Deserialize)]
pub struct FormulaDetails {
    pub description: String,
    pub session_count: i32,
    pub price_cents: i32,
    /// "15 weeks", "6 months", "1 year"
    pub validity: String,
}

/// Body of PATCH /activities/:id/single-session-price (admin).
#[derive(Debug, Deserialize)]
pub struct SingleSessionPriceRequest {
    pub price_cents: i32,
}

impl FormulaDetails {
    /// None if valid, otherwise the message for the admin (422).
    pub fn validation_error(&self) -> Option<&'static str> {
        if self.description.trim().is_empty() {
            return Some("La description est obligatoire");
        }
        if self.session_count <= 0 {
            return Some("Le nombre de séances doit être positif");
        }
        if self.price_cents <= 0 {
            return Some("Le prix doit être positif");
        }
        // "<nombre> <unité>" : vérifié ici pour éviter qu'un texte invalide fasse planter PostgreSQL (500)
        let mut parts = self.validity.split_whitespace();
        let valid = matches!(
            (parts.next().and_then(|n| n.parse::<u32>().ok()), parts.next(), parts.next()),
            (Some(n), Some("days" | "weeks" | "months" | "years" | "day" | "week" | "month" | "year"), None) if n > 0
        );
        if !valid {
            return Some("Durée invalide (ex. « 15 weeks », « 1 year »)");
        }
        None
    }
}