use chrono::NaiveDate;
use serde::Deserialize;

/// Paramètres facultatifs de GET /planning (dates incluses).
#[derive(Deserialize)]
pub struct PlanningQuery {
    pub from: Option<NaiveDate>,
    pub to: Option<NaiveDate>,
}
