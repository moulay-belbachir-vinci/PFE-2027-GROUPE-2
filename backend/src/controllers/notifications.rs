use axum::{
    extract::State,
    routing::{get, patch},
    Json, Router,
};
use serde_json::{json, Value};
use uuid::Uuid;

use crate::errors::AppError;
use crate::extractors::{auth_user::AuthUser, json::AppPath};
use crate::models::notification::Notification;
use crate::state::AppState;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/notifications", get(get_my_notifications))
        .route("/notifications/read-all", patch(mark_all_notifications_read))
        .route("/notifications/:id/read", patch(mark_notification_read))
}

/// Liste les notifications de l'utilisateur connecté (plus récentes en premier).
async fn get_my_notifications(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<Vec<Notification>>, AppError> {
    let notifications = state.notifications.find_by_user(auth.id).await?;
    Ok(Json(notifications))
}

/// Marque une notification comme lue (uniquement si elle appartient à l'utilisateur connecté).
async fn mark_notification_read(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>,
) -> Result<Json<Notification>, AppError> {
    let notification = state
        .notifications
        .mark_as_read(id, auth.id)
        .await?
        .ok_or_else(|| AppError::NotFound("Notification introuvable".into()))?;

    Ok(Json(notification))
}

/// Marque toutes les notifications de l'utilisateur connecté comme lues.
async fn mark_all_notifications_read(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<Value>, AppError> {
    let updated = state.notifications.mark_all_as_read(auth.id).await?;
    Ok(Json(json!({ "updated": updated })))
}

#[cfg(test)]
mod tests {
    use axum::{
        body::Body,
        http::{Request, StatusCode},
    };
    use chrono::Utc;
    use mockall::predicate::eq;
    use uuid::Uuid;

    use crate::models::notification::Notification;
    use crate::models::role::Role;
    use crate::repositories::health_repository::MockHealthRepository;
    use crate::repositories::notification_repository::MockNotificationRepository;
    use crate::repositories::user_repository::MockUserRepository;
    use crate::services::email_service::MockEmailService;
    use crate::test_utils::{
        get, get_as, send, test_app, test_app_with_services, token_for, users_with_role,
    };

    fn sample_notification(user_id: Uuid, is_read: bool) -> Notification {
        Notification {
            id: Uuid::now_v7(),
            user_id,
            title: "Réservation confirmée".into(),
            message: "Votre réservation pour le cours Aquabike est confirmée.".into(),
            is_read,
            created_at: Utc::now(),
        }
    }

    #[tokio::test]
    async fn get_notifications_returns_401_without_token() {
        let (status, body) = send(
            test_app(MockUserRepository::new(), MockHealthRepository::new()),
            get("/api/notifications"),
        )
        .await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
        assert_eq!(body["code"], "unauthorized");
    }

    #[tokio::test]
    async fn get_notifications_returns_users_notifications() {
        let user_id = Uuid::now_v7();
        let token = token_for(user_id, Role::Client);
        let notif = sample_notification(user_id, false);
        let expected_id = notif.id;

        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_find_by_user()
            .with(eq(user_id))
            .returning(move |_| Ok(vec![notif.clone()]));

        let app = test_app_with_services(
            users_with_role(Role::Client),
            MockHealthRepository::new(),
            notifications,
            MockEmailService::new(),
        );
        let (status, body) = send(app, get_as("/api/notifications", &token)).await;

        assert_eq!(status, StatusCode::OK);
        let list = body.as_array().expect("array");
        assert_eq!(list.len(), 1);
        assert_eq!(list[0]["id"], expected_id.to_string());
        assert_eq!(list[0]["is_read"], false);
    }

    #[tokio::test]
    async fn mark_notification_read_returns_404_when_missing_or_not_owned() {
        let user_id = Uuid::now_v7();
        let notif_id = Uuid::now_v7();
        let token = token_for(user_id, Role::Client);

        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_mark_as_read()
            .with(eq(notif_id), eq(user_id))
            .returning(|_, _| Ok(None));

        let app = test_app_with_services(
            users_with_role(Role::Client),
            MockHealthRepository::new(),
            notifications,
            MockEmailService::new(),
        );
        let req = Request::patch(format!("/api/notifications/{notif_id}/read"))
            .header("authorization", format!("Bearer {token}"))
            .body(Body::empty())
            .unwrap();
        let (status, body) = send(app, req).await;

        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(body["code"], "not_found");
    }

    #[tokio::test]
    async fn mark_notification_read_updates_and_returns_notification() {
        let user_id = Uuid::now_v7();
        let notif = sample_notification(user_id, true);
        let notif_id = notif.id;
        let token = token_for(user_id, Role::Client);

        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_mark_as_read()
            .with(eq(notif_id), eq(user_id))
            .returning(move |_, _| Ok(Some(notif.clone())));

        let app = test_app_with_services(
            users_with_role(Role::Client),
            MockHealthRepository::new(),
            notifications,
            MockEmailService::new(),
        );
        let req = Request::patch(format!("/api/notifications/{notif_id}/read"))
            .header("authorization", format!("Bearer {token}"))
            .body(Body::empty())
            .unwrap();
        let (status, body) = send(app, req).await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["id"], notif_id.to_string());
        assert_eq!(body["is_read"], true);
    }

    #[tokio::test]
    async fn mark_all_notifications_read_returns_updated_count() {
        let user_id = Uuid::now_v7();
        let token = token_for(user_id, Role::Client);

        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_mark_all_as_read()
            .with(eq(user_id))
            .returning(|_| Ok(3));

        let app = test_app_with_services(
            users_with_role(Role::Client),
            MockHealthRepository::new(),
            notifications,
            MockEmailService::new(),
        );
        let req = Request::patch("/api/notifications/read-all")
            .header("authorization", format!("Bearer {token}"))
            .body(Body::empty())
            .unwrap();
        let (status, body) = send(app, req).await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["updated"], 3);
    }
}
