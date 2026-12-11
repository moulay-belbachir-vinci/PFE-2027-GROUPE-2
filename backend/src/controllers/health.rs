use axum::{extract::State, routing::get, Json, Router};
use serde_json::{json, Value};
use crate::state::AppState;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/health", get(health))
}

/// Vérifie que l'API tourne et qu'elle parle bien à la base.
async fn health(State(state): State<AppState>) -> Json<Value> {
    let db_ok = state.health.ping().await;
    Json(json!({ "api": "ok", "db": if db_ok { "ok" } else { "error" } }))
}

#[cfg(test)]
mod tests {
    use axum::http::StatusCode;
    use serde_json::json;

    use crate::repositories::health_repository::MockHealthRepository;
    use crate::repositories::user_repository::MockUserRepository;
    use crate::test_utils::{get, send, test_app};

    #[tokio::test]
    async fn health_ok_when_db_reachable() {
        let mut health = MockHealthRepository::new();
        health.expect_ping().times(1).returning(|| true);

        let (status, body) = send(test_app(MockUserRepository::new(), health), get("/api/health")).await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body, json!({ "api": "ok", "db": "ok" }));
    }

    #[tokio::test]
    async fn health_reports_db_error_when_db_unreachable() {
        let mut health = MockHealthRepository::new();
        health.expect_ping().times(1).returning(|| false);

        let (status, body) = send(test_app(MockUserRepository::new(), health), get("/api/health")).await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body, json!({ "api": "ok", "db": "error" }));
    }

    #[tokio::test]
    async fn unknown_route_returns_json_404() {
        let (status, body) = send(
            test_app(MockUserRepository::new(), MockHealthRepository::new()),
            get("/api/does-not-exist"),
        )
        .await;

        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(body["code"], "not_found");
    }
}
