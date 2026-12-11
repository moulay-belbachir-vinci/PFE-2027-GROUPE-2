//! Outils partagés par les tests unitaires (mock) des contrôleurs.

use std::sync::Arc;

use axum::{body::Body, http::Request, Router};
use http_body_util::BodyExt;
use serde_json::Value;
use sqlx::postgres::PgPoolOptions;
use tower::ServiceExt;
use uuid::Uuid;

use crate::app::build_router;
use crate::config::{Config, S3Config};
use crate::models::role::Role;
use crate::repositories::health_repository::MockHealthRepository;
use crate::repositories::notification_repository::MockNotificationRepository;
use crate::repositories::password_reset_repository::MockPasswordResetRepository;
use crate::repositories::subscription_deferral_repository::MockSubscriptionDeferralRepository;
use crate::repositories::user_repository::MockUserRepository;
use crate::services::email_service::MockEmailService;
use crate::services::storage_service::MockFileStorage;
use crate::state::AppState;
use crate::utils::jwt::create_token;

pub const TEST_JWT_SECRET: &str = "test-secret";

pub fn test_config() -> Config {
    Config {
        jwt_secret: TEST_JWT_SECRET.to_owned(),
        jwt_expiration_seconds: Some(3600),
        port: 0,
        mailjet: None,
        stripe_secret_key: None,
        stripe_webhook_secret: None,
        frontend_url: "http://localhost:5173".to_owned(),
        s3: S3Config {
            endpoint: "http://localhost:1".to_owned(),
            region: "us-east-1".to_owned(),
            bucket: "test".to_owned(),
            access_key: "test".to_owned(),
            secret_key: "test".to_owned(),
        },
    }
}

/// Construit l'application avec des repositories mockés
/// Le pool PostgreSQL est "lazy" : aucune connexion n'est ouverte tant qu'il n'est pas utilisé
pub fn test_app(users: MockUserRepository, health: MockHealthRepository) -> Router {
    test_app_with_services(
        users,
        health,
        MockNotificationRepository::new(),
        MockEmailService::new(),
    )
}

pub fn test_app_with_services(
    users: MockUserRepository,
    health: MockHealthRepository,
    notifications: MockNotificationRepository,
    email: MockEmailService,
) -> Router {
    test_app_with_all_services(
        users,
        health,
        notifications,
        MockPasswordResetRepository::new(),
        email,
    )
}

pub fn test_app_with_all_services(
    users: MockUserRepository,
    health: MockHealthRepository,
    notifications: MockNotificationRepository,
    password_resets: MockPasswordResetRepository,
    email: MockEmailService,
) -> Router {
    let db = PgPoolOptions::new()
        .connect_lazy("postgres://test:test@localhost:1/test")
        .expect("lazy pool");

    build_router(AppState {
        db,
        config: test_config(),
        users: Arc::new(users),
        health: Arc::new(health),
        notifications: Arc::new(notifications),
        password_resets: Arc::new(password_resets),
        deferrals: Arc::new(MockSubscriptionDeferralRepository::new()),
        email: Arc::new(email),
        storage: Arc::new(MockFileStorage::new()),
    })
}

/// Construit l'application en injectant les mocks de stockage et de reports d'abonnement.
pub fn test_app_with_deferrals(
    users: MockUserRepository,
    deferrals: MockSubscriptionDeferralRepository,
    storage: MockFileStorage,
    notifications: MockNotificationRepository,
    email: MockEmailService,
) -> Router {
    let db = PgPoolOptions::new()
        .connect_lazy("postgres://test:test@localhost:1/test")
        .expect("lazy pool");

    build_router(AppState {
        db,
        config: test_config(),
        users: Arc::new(users),
        health: Arc::new(MockHealthRepository::new()),
        notifications: Arc::new(notifications),
        password_resets: Arc::new(MockPasswordResetRepository::new()),
        deferrals: Arc::new(deferrals),
        email: Arc::new(email),
        storage: Arc::new(storage),
    })
}

/// Envoie une requête à l'application et renvoie (status, body JSON ou Null)
pub async fn send(app: Router, request: Request<Body>) -> (axum::http::StatusCode, Value) {
    let response = app.oneshot(request).await.expect("request failed");
    let status = response.status();
    let bytes = response.into_body().collect().await.unwrap().to_bytes();
    let body = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    (status, body)
}

pub fn get(uri: &str) -> Request<Body> {
    Request::get(uri).body(Body::empty()).unwrap()
}

pub fn post_json(uri: &str, body: Value) -> Request<Body> {
    Request::post(uri)
        .header("content-type", "application/json")
        .body(Body::from(body.to_string()))
        .unwrap()
}

/// Mock où l'utilisateur du token existe avec ce rôle.
/// Nécessaire pour toute requête authentifiée : `AuthUser` relit le rôle en base à chaque fois.
pub fn users_with_role(role: Role) -> MockUserRepository {
    let mut users = MockUserRepository::new();
    users
        .expect_find_role_by_id()
        .returning(move |_| Ok(Some(role.as_str().to_owned())));
    users
}

/// Token JWT valide (signé avec le secret de test) pour un utilisateur donné.
pub fn token_for(id: Uuid, role: Role) -> String {
    create_token(id, role, &test_config()).expect("token")
}

/// Requête POST authentifiée avec un body JSON.
pub fn post_json_as(uri: &str, body: Value, token: &str) -> Request<Body> {
    Request::post(uri)
        .header("authorization", format!("Bearer {token}"))
        .header("content-type", "application/json")
        .body(Body::from(body.to_string()))
        .unwrap()
}

/// Requête PATCH authentifiée avec un body JSON.
pub fn patch_json_as(uri: &str, body: Value, token: &str) -> Request<Body> {
    Request::patch(uri)
        .header("authorization", format!("Bearer {token}"))
        .header("content-type", "application/json")
        .body(Body::from(body.to_string()))
        .unwrap()
}

/// Requête GET authentifiée (`Authorization: Bearer <token>`).
pub fn get_as(uri: &str, token: &str) -> Request<Body> {
    Request::get(uri)
        .header("authorization", format!("Bearer {token}"))
        .body(Body::empty())
        .unwrap()
}
