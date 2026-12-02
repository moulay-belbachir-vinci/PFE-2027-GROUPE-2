use sqlx::{postgres::PgPoolOptions, PgPool};

// Connexion à PostgreSQL + exécution des migrations (dossier ./migrations)
pub async fn connect() -> Result<PgPool, sqlx::Error> {
    let database_url = std::env::var("DATABASE_URL")
        .expect("DATABASE_URL must be set.");

    let db = PgPoolOptions::new()
        .max_connections(10)
        .connect(&database_url)
        .await?;

    sqlx::migrate!("./migrations")
        .run(&db)
        .await?;

    Ok(db)
}