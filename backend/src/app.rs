use axum::Router;
use tower_http::cors::CorsLayer;

use crate::controllers::{auth, health, horaire, users};
use crate::state::AppState;

/// Construit le routeur complet de l'API (utilisé par `main` et par les tests).
pub fn build_router(state: AppState) -> Router {
    // Ajoutez vos routes ou routers ici
    let api = Router::new()
        .merge(health::router())
        .merge(users::router())
        .merge(auth::router())
        .route("/horaires", axum::routing::get(horaire::get_all));

    Router::new()
        .nest("/api", api)
        .with_state(state)
        .layer(CorsLayer::permissive()) // dev uniquement
}
