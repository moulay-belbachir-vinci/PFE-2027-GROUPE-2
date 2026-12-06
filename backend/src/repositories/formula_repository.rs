use sqlx::PgPool;
use uuid::Uuid;

use crate::models::formula::Formula;

/// The sort struct needed to create a New Formula
#[derive(Debug, Clone)]
pub struct NewFormula {
    pub activity_id: Uuid,
    pub description: String,
    /// None = unlimited sessions case (1 year subscription)
    pub session_count: Option<i32>,
    pub price_cents: i32,
    /// PostgreSQL interval as text, e.g. "12 weeks", "5 months", "1 year".
    pub validity: String,
}

/// This function is used to find a formula by his uuid.
pub async fn find_by_id(db: &PgPool, id: Uuid) -> Result<Option<Formula>, sqlx::Error> {
    sqlx::query_as::<_, Formula>(
        "SELECT id, activity_id, description, session_count, price_cents, active
             FROM formula
             WHERE id = $1",
    ).bind(id)
        .fetch_optional(db)
        .await
}


/// This function is used to find a list of active formulas by his activity_id FK
pub async fn find_active_formulas_by_activity_id(db: &PgPool, activity_id: Uuid) -> Result<Vec<Formula>, sqlx::Error> {
    sqlx::query_as::<_, Formula>(
        "SELECT id, activity_id, description, session_count, price_cents, active
        FROM formula
        WHERE activity_id = $1 AND active = TRUE"
    ).bind(activity_id).fetch_all(db).await
}

pub async fn create_formula(db: &PgPool, formula: NewFormula) -> Result<Formula, sqlx::Error> {
    sqlx::query_as::<_, Formula>(
    "INSERT INTO formula (activity_id, description, session_count, price_cents, validity)
        VALUES ($1, $2, $3, $4, $5::interval)
        RETURNING id, activity_id, description, session_count, price_cents, active"

    ).bind(formula.activity_id)
        .bind(formula.description)
        .bind(formula.session_count)
        .bind(formula.price_cents)
        .bind(formula.validity)
        .fetch_one(db).await
}

