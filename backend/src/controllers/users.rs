use axum::{extract::State, routing::get, extract::Path, http::StatusCode, Json, Router};
use uuid::Uuid;

use crate::state::AppState;
use crate::dtos::user_response::UserResponse;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/users", get(get_users))
        .route("/users/:id", get(get_user))
}

async fn get_users(
    State(state): State<AppState>,
) -> Result<Json<Vec<UserResponse>>, StatusCode> {
    let users = state.users.find_all().await.map_err(|e| {
        tracing::error!("failed to fetch users: {e}");
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(users))
}

async fn get_user(
    State(state): State<AppState>,
    Path(id): Path<Uuid>
) -> Result<Json<UserResponse>, StatusCode> {
    let user = state
        .users
        .find_by_id(id)
        .await
        .map_err(|e| {
            tracing::error!("failed to fetch user {id}: {e}");
            StatusCode::INTERNAL_SERVER_ERROR
        })?
        .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(user))
}

#[cfg(test)]
mod tests {
    use axum::http::StatusCode;
    use chrono::NaiveDate;
    use mockall::predicate::eq;
    use uuid::Uuid;

    use crate::dtos::user_response::UserResponse;
    use crate::repositories::health_repository::MockHealthRepository;
    use crate::repositories::user_repository::MockUserRepository;
    use crate::test_utils::{get, send, test_app};

    fn user(id: Uuid, email: &str) -> UserResponse {
        UserResponse {
            id,
            first_name: "Jane".into(),
            last_name: "Doe".into(),
            email: email.into(),
            birth_date: NaiveDate::from_ymd_opt(2000, 1, 1).unwrap(),
            role: "user".into(),
        }
    }

    #[tokio::test]
    async fn get_users_returns_all_users() {
        let (id1, id2) = (Uuid::now_v7(), Uuid::now_v7());
        let mut users = MockUserRepository::new();
        users
            .expect_find_all()
            .times(1)
            .returning(move || Ok(vec![user(id1, "a@kineline.be"), user(id2, "b@kineline.be")]));

        let (status, body) = send(test_app(users, MockHealthRepository::new()), get("/api/users")).await;

        assert_eq!(status, StatusCode::OK);
        let list = body.as_array().expect("array");
        assert_eq!(list.len(), 2);
        assert_eq!(list[0]["id"], id1.to_string());
        assert_eq!(list[0]["email"], "a@kineline.be");
        assert_eq!(list[0]["birth_date"], "2000-01-01");
        assert_eq!(list[1]["id"], id2.to_string());
        // le hash du mot de passe ne doit jamais être exposé
        assert!(list[0].get("password_hash").is_none());
    }

    #[tokio::test]
    async fn get_users_returns_empty_list() {
        let mut users = MockUserRepository::new();
        users.expect_find_all().returning(|| Ok(vec![]));

        let (status, body) = send(test_app(users, MockHealthRepository::new()), get("/api/users")).await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body, serde_json::json!([]));
    }

    #[tokio::test]
    async fn get_users_returns_500_on_db_error() {
        let mut users = MockUserRepository::new();
        users.expect_find_all().returning(|| Err(sqlx::Error::PoolTimedOut));

        let (status, _) = send(test_app(users, MockHealthRepository::new()), get("/api/users")).await;

        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
    }

    #[tokio::test]
    async fn get_user_returns_user_when_found() {
        let id = Uuid::now_v7();
        let mut users = MockUserRepository::new();
        users
            .expect_find_by_id()
            .with(eq(id))
            .times(1)
            .returning(move |id| Ok(Some(user(id, "jane@kineline.be"))));

        let (status, body) =
            send(test_app(users, MockHealthRepository::new()), get(&format!("/api/users/{id}"))).await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["id"], id.to_string());
        assert_eq!(body["email"], "jane@kineline.be");
        assert_eq!(body["role"], "user");
    }

    #[tokio::test]
    async fn get_user_returns_404_when_missing() {
        let mut users = MockUserRepository::new();
        users.expect_find_by_id().returning(|_| Ok(None));

        let (status, _) = send(
            test_app(users, MockHealthRepository::new()),
            get(&format!("/api/users/{}", Uuid::now_v7())),
        )
        .await;

        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn get_user_returns_400_on_invalid_uuid() {
        // le repository ne doit pas être appelé
        let users = MockUserRepository::new();

        let (status, _) =
            send(test_app(users, MockHealthRepository::new()), get("/api/users/not-a-uuid")).await;

        assert_eq!(status, StatusCode::BAD_REQUEST);
    }

    #[tokio::test]
    async fn get_user_returns_500_on_db_error() {
        let mut users = MockUserRepository::new();
        users.expect_find_by_id().returning(|_| Err(sqlx::Error::PoolTimedOut));

        let (status, _) = send(
            test_app(users, MockHealthRepository::new()),
            get(&format!("/api/users/{}", Uuid::now_v7())),
        )
        .await;

        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
    }
}
