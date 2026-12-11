use axum::Router;
use tower_http::cors::CorsLayer;

use crate::controllers::{closure, schedule};
use crate::controllers::{activity, auth, formula, health, medical_certificate, notifications, payment, reservations, session, subscription, subscription_deferral, users, webhook};
use crate::errors::route_not_found;
use crate::state::AppState;

/// Construit le routeur complet de l'API (utilisé par `main` et par les tests).
pub fn build_router(state: AppState) -> Router {
    // Ajoutez vos routes ou routers ici
    let api = Router::new()
        .merge(health::router())
        .merge(users::router())
        .merge(auth::router())
        .merge(activity::router())
        .merge(session::router())
        .merge(reservations::router())
        .merge(closure::router())
        .merge(schedule::router())
        .merge(notifications::router())
        .merge(subscription::router())
        .merge(formula::router())
        .merge(webhook::router())
        .merge(payment::router())
        .merge(medical_certificate::router())
        .merge(subscription_deferral::router());

    Router::new()
        .nest("/api", api)
        .fallback(route_not_found) // 404 au format JSON pour les routes inconnues
        .with_state(state)
        .layer(CorsLayer::permissive()) // dev uniquement
}
