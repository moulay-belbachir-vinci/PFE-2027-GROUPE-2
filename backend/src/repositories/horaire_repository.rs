use sqlx::PgPool;
use crate::models::horaire::Horaire;

pub async fn get_all(db: &PgPool) -> Result<Vec<Horaire>, sqlx::Error> {
    let horaires = sqlx::query_as::<_, Horaire>(
        "SELECT id, activite_id, jour_semaine,
                heure_debut, heure_fin, active
         FROM horaire
         ORDER BY jour_semaine, heure_debut"
    )
        .fetch_all(db)
        .await?;

    Ok(horaires)
}