use serde::Serialize;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::models::formula::Formula;

/// The columns of the `Formula` struct. `validity::text`: sqlx can't read an INTERVAL into a String.
const FORMULA_COLUMNS: &str = "id, activity_id, description, session_count, price_cents, active, validity::text AS validity";

// All those methods are used to get, create, update or delete (deactivate) a formula in the database.

/// The struct needed to create a New Formula
#[derive(Debug, Clone)]
pub struct NewFormula {
    pub activity_id: Uuid,
    pub description: String,
    pub session_count: i32,
    pub price_cents: i32,
    /// PostgreSQL interval as text, e.g. "12 weeks", "5 months", "1 year".
    pub validity: String,
}

/// The fields an admin can change on an existing formula.
/// The activity of a formula cannot be changed: create a new formula instead.
#[derive(Debug, Clone)]
pub struct FormulaUpdate {
    pub description: String,
    pub session_count: i32,
    pub price_cents: i32,
    /// PostgreSQL interval as text, e.g. "12 weeks", "5 months", "1 year".
    pub validity: String,
}

/// The single-session price of an activity (None = not sold by the session).
#[derive(Debug, Serialize, FromRow)]
pub struct SingleSessionPrice {
    pub activity_id: Uuid,
    pub activity_name: String,
    pub price_cents: Option<i32>,
}

/// This function is used to find a formula by his uuid.
pub async fn find_by_id(db: &PgPool, id: Uuid) -> Result<Option<Formula>, sqlx::Error> {
    let sql = format!("SELECT {FORMULA_COLUMNS} FROM formula WHERE id = $1");
    sqlx::query_as::<_, Formula>(&sql)
        .bind(id)
        .fetch_optional(db)
        .await
}
/// This function is used to find a list of active formulas by his activity_id FK
pub async fn find_active_formulas_by_activity_id(
    db: &PgPool,
    activity_id: Uuid,
) -> Result<Vec<Formula>, sqlx::Error> {
    let sql = format!(
        "SELECT {FORMULA_COLUMNS} FROM formula WHERE activity_id = $1 AND active = TRUE ORDER BY price_cents"
    );
    sqlx::query_as::<_, Formula>(&sql)
    .bind(activity_id)
    .fetch_all(db)
    .await
}

/// The method to create a new formula
pub async fn create_formula(db: &PgPool, formula: NewFormula) -> Result<Formula, sqlx::Error> {
    let sql = format!(
        "INSERT INTO formula (activity_id, description, session_count, price_cents, validity)
         VALUES ($1, $2, $3, $4, $5::interval)
         RETURNING {FORMULA_COLUMNS}"
    );
    sqlx::query_as::<_, Formula>(&sql)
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
    let sql = format!(
        "UPDATE formula
         SET description = $2, session_count = $3, price_cents = $4, validity = $5::interval
         WHERE id = $1
         RETURNING {FORMULA_COLUMNS}"
    );
    sqlx::query_as::<_, Formula>(&sql)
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

pub async fn find_single_session_prices(db: &PgPool) -> Result<Vec<SingleSessionPrice>, sqlx::Error> {
    sqlx::query_as::<_, SingleSessionPrice>(
        "SELECT id AS activity_id, name AS activity_name, single_session_price_cents AS price_cents
         FROM activity ORDER BY name",
    )
        .fetch_all(db)
        .await
}

/// Returns false if no activity has this id.
pub async fn update_single_session_price(db: &PgPool, activity_id: Uuid, price_cents: i32) -> Result<bool, sqlx::Error> {
    let result = sqlx::query("UPDATE activity SET single_session_price_cents = $2 WHERE id = $1")
        .bind(activity_id)
        .bind(price_cents)
        .execute(db)
        .await?;
    Ok(result.rows_affected() > 0)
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
