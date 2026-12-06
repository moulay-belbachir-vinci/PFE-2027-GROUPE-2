use sqlx::PgPool;
use uuid::Uuid;

use crate::models::formula::Formula;

// All those methods are used to get, create, update or delete (deactivate) a formula in the database.

/// The struct needed to create a New Formula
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

/// The fields an admin can change on an existing formula.
/// The activity of a formula cannot be changed: create a new formula instead.
#[derive(Debug, Clone)]
pub struct FormulaUpdate {
    pub description: String,
    /// None = unlimited sessions.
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
    )
    .bind(id)
    .fetch_optional(db)
    .await
}

/// This function is used to find a list of active formulas by his activity_id FK
pub async fn find_active_formulas_by_activity_id(
    db: &PgPool,
    activity_id: Uuid,
) -> Result<Vec<Formula>, sqlx::Error> {
    sqlx::query_as::<_, Formula>(
        "SELECT id, activity_id, description, session_count, price_cents, active
        FROM formula
        WHERE activity_id = $1 AND active = TRUE",
    )
    .bind(activity_id)
    .fetch_all(db)
    .await
}

/// The method to create a new formula
pub async fn create_formula(db: &PgPool, formula: NewFormula) -> Result<Formula, sqlx::Error> {
    sqlx::query_as::<_, Formula>(
        "INSERT INTO formula (activity_id, description, session_count, price_cents, validity)
        VALUES ($1, $2, $3, $4, $5::interval)
        RETURNING id, activity_id, description, session_count, price_cents, active",
    )
    .bind(formula.activity_id)
    .bind(formula.description)
    .bind(formula.session_count)
    .bind(formula.price_cents)
    .bind(formula.validity)
    .fetch_one(db)
    .await
}

/// Updates a formula we want to keep, but whose details change (price, validity...).
/// Returns `None` if no formula has this id.
pub async fn update_formula(
    db: &PgPool,
    id: Uuid,
    formula: FormulaUpdate,
) -> Result<Option<Formula>, sqlx::Error> {
    sqlx::query_as::<_, Formula>(
        "UPDATE formula
         SET description = $2, session_count = $3, price_cents = $4, validity = $5::interval
         WHERE id = $1
         RETURNING id, activity_id, description, session_count, price_cents, active",
    )
    .bind(id)
    .bind(formula.description)
    .bind(formula.session_count)
    .bind(formula.price_cents)
    .bind(formula.validity)
    .fetch_optional(db)
    .await
}

/// This method soft delete (deactivate) a formula
/// Soft delete mean we don't really delete it for accounting for example
/// We keep it but cannot use it.
/// Returns `false` if no formula has this id.
pub async fn deactivate_formula(db: &PgPool, id: Uuid) -> Result<bool, sqlx::Error> {
    let result = sqlx::query("UPDATE formula SET active = FALSE WHERE id = $1")
        .bind(id)
        .execute(db)
        .await?;

    Ok(result.rows_affected() > 0)
}
