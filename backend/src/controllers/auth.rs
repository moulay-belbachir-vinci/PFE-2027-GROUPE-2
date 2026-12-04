use axum::{extract::State, routing::{get, post}, Json, Router};
use serde_json::{json, Value};

use crate::dtos::login_request::LoginRequest;
use crate::dtos::login_response::LoginResponse;
use crate::dtos::me_response::MeResponse;
use crate::errors::AppError;
use crate::extractors::{auth_user::AuthUser, json::AppJson};
use crate::models::role::Role;
use crate::state::AppState;
use crate::utils::{jwt::create_token, password::verify_password};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/auth/login", post(login))
        .route("/auth/register", post(register))
        .route("/auth/me", get(me))
}

async fn login(
    State(state): State<AppState>,
    AppJson(payload): AppJson<LoginRequest>, // body JSON en DERNIER : il consomme la requête
) -> Result<Json<LoginResponse>, AppError> {
    // même message dans les deux cas : on ne révèle pas si l'email existe
    let invalid = || AppError::Unauthorized("Email ou mot de passe incorrect".into());

    let email = payload.email.trim().to_lowercase();

    let user = state
        .users
        .find_credentials_by_email(&email)
        .await?
        .ok_or_else(invalid)?;

    if !verify_password(&payload.password, &user.password_hash) {
        return Err(invalid());
    }

    // la base garantit (CHECK) que le rôle est valide ; sinon c'est une erreur interne
    let role: Role = user.role.parse()?;
    let token = create_token(user.id, role, &state.config)?;

    Ok(Json(LoginResponse { token }))
}

/// L'utilisateur connecté (lu depuis son token), relu en base pour avoir des données à jour.
async fn me(State(state): State<AppState>, auth: AuthUser) -> Result<Json<MeResponse>, AppError> {
    // token valide mais compte supprimé entre-temps : on le traite comme non authentifié
    let user = state
        .users
        .find_by_id(auth.id)
        .await?
        .ok_or_else(|| AppError::Unauthorized("Utilisateur introuvable".into()))?;

    Ok(Json(MeResponse {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        role: auth.role, // déjà relu en base par AuthUser
    }))
}

async fn register(State(_state): State<AppState>) -> Json<Value> {
    Json(json!({"": ""}))
}

#[cfg(test)]
mod tests {
    use axum::{body::Body, http::{Request, StatusCode}};
    use mockall::predicate::eq;
    use serde_json::json;
    use uuid::Uuid;

    use crate::models::role::Role;
    use crate::repositories::health_repository::MockHealthRepository;
    use crate::repositories::user_repository::{MockUserRepository, UserCredentials};
    use crate::dtos::user_response::UserResponse;
    use crate::test_utils::{get, get_as, post_json, send, test_app, test_config, token_for, users_with_role};
    use crate::utils::{jwt::verify_token, password::hash_password};

    const EMAIL: &str = "admin@kineline.be";
    const PASSWORD: &str = "admin";

    /// Mock qui connaît un seul utilisateur (EMAIL / PASSWORD).
    fn repo_with_user(id: Uuid, role: &'static str) -> MockUserRepository {
        let hash = hash_password(PASSWORD).unwrap();
        let mut users = MockUserRepository::new();
        users
            .expect_find_credentials_by_email()
            .returning(move |email| {
                Ok((email == EMAIL).then(|| UserCredentials {
                    id,
                    password_hash: hash.clone(),
                    role: role.to_owned(),
                }))
            });
        users
    }

    fn login(email: &str, password: &str) -> Request<Body> {
        post_json("/api/auth/login", json!({ "email": email, "password": password }))
    }

    #[tokio::test]
    async fn login_returns_valid_jwt_on_good_credentials() {
        let id = Uuid::now_v7();
        let app = test_app(repo_with_user(id, "admin"), MockHealthRepository::new());

        let (status, body) = send(app, login(EMAIL, PASSWORD)).await;

        assert_eq!(status, StatusCode::OK);
        let token = body["token"].as_str().expect("token string");
        let claims = verify_token(token, &test_config()).expect("token valide");
        assert_eq!(claims.sub, id);
        assert_eq!(claims.role, Role::Admin);
        assert_eq!(claims.exp, Some(claims.iat + 3600));
    }

    #[tokio::test]
    async fn login_normalizes_email_before_lookup() {
        let mut users = MockUserRepository::new();
        let hash = hash_password(PASSWORD).unwrap();
        users
            .expect_find_credentials_by_email()
            .with(eq(EMAIL))
            .times(1)
            .returning(move |_| {
                Ok(Some(UserCredentials {
                    id: Uuid::now_v7(),
                    password_hash: hash.clone(),
                    role: "client".into(),
                }))
            });
        let app = test_app(users, MockHealthRepository::new());

        let (status, _) = send(app, login("  Admin@KineLine.BE ", PASSWORD)).await;

        assert_eq!(status, StatusCode::OK);
    }

    #[tokio::test]
    async fn login_returns_401_on_wrong_password() {
        let app = test_app(repo_with_user(Uuid::now_v7(), "admin"), MockHealthRepository::new());

        let (status, body) = send(app, login(EMAIL, "wrong")).await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
        assert!(body.get("token").is_none());
        assert_eq!(body["code"], "unauthorized");
    }

    #[tokio::test]
    async fn login_returns_500_when_db_role_is_unknown() {
        let app = test_app(repo_with_user(Uuid::now_v7(), "superuser"), MockHealthRepository::new());

        let (status, body) = send(app, login(EMAIL, PASSWORD)).await;

        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(body["code"], "internal_error");
    }

    #[tokio::test]
    async fn login_returns_401_on_unknown_email() {
        let app = test_app(repo_with_user(Uuid::now_v7(), "admin"), MockHealthRepository::new());

        let (status, _) = send(app, login("nobody@kineline.be", PASSWORD)).await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn login_returns_401_on_corrupted_hash() {
        let mut users = MockUserRepository::new();
        users.expect_find_credentials_by_email().returning(|_| {
            Ok(Some(UserCredentials {
                id: Uuid::now_v7(),
                password_hash: "not-a-phc-hash".into(),
                role: "client".into(),
            }))
        });
        let app = test_app(users, MockHealthRepository::new());

        let (status, _) = send(app, login(EMAIL, PASSWORD)).await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn login_returns_500_on_db_error() {
        let mut users = MockUserRepository::new();
        users
            .expect_find_credentials_by_email()
            .returning(|_| Err(sqlx::Error::PoolTimedOut));
        let app = test_app(users, MockHealthRepository::new());

        let (status, _) = send(app, login(EMAIL, PASSWORD)).await;

        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
    }

    #[tokio::test]
    async fn login_returns_422_when_field_missing() {
        // le repository ne doit pas être appelé
        let app = test_app(MockUserRepository::new(), MockHealthRepository::new());

        let (status, body) = send(app, post_json("/api/auth/login", json!({ "email": EMAIL }))).await;

        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body["code"], "validation_error");
    }

    #[tokio::test]
    async fn login_returns_400_on_malformed_json() {
        let app = test_app(MockUserRepository::new(), MockHealthRepository::new());
        let request = Request::post("/api/auth/login")
            .header("content-type", "application/json")
            .body(Body::from("{ not json"))
            .unwrap();

        let (status, body) = send(app, request).await;

        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert_eq!(body["code"], "bad_request");
    }

    #[tokio::test]
    async fn login_returns_415_without_json_content_type() {
        let app = test_app(MockUserRepository::new(), MockHealthRepository::new());
        let request = Request::post("/api/auth/login")
            .body(Body::from(json!({ "email": EMAIL, "password": PASSWORD }).to_string()))
            .unwrap();

        let (status, body) = send(app, request).await;

        assert_eq!(status, StatusCode::UNSUPPORTED_MEDIA_TYPE);
        assert_eq!(body["code"], "unsupported_media_type");
    }

    // ---------- GET /auth/me ----------

    fn db_user(id: Uuid, role: &str) -> UserResponse {
        UserResponse {
            id,
            first_name: "Jane".into(),
            last_name: "Doe".into(),
            email: "jane@kineline.be".into(),
            birth_date: chrono::NaiveDate::from_ymd_opt(2000, 1, 1).unwrap(),
            role: role.into(),
        }
    }

    #[tokio::test]
    async fn me_returns_connected_user() {
        let id = Uuid::now_v7();
        let mut users = users_with_role(Role::Student);
        users
            .expect_find_by_id()
            .with(eq(id))
            .times(1)
            .returning(|id| Ok(Some(db_user(id, "student"))));

        let (status, body) = send(
            test_app(users, MockHealthRepository::new()),
            get_as("/api/auth/me", &token_for(id, Role::Student)),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(
            body,
            json!({
                "id": id.to_string(),
                "first_name": "Jane",
                "last_name": "Doe",
                "email": "jane@kineline.be",
                "role": "student",
            })
        );
    }

    #[tokio::test]
    async fn me_returns_role_from_database_not_token() {
        let id = Uuid::now_v7();
        // le token dit client, la base dit admin (AuthUser relit le rôle en base)
        let mut users = users_with_role(Role::Admin);
        users.expect_find_by_id().returning(|id| Ok(Some(db_user(id, "admin"))));

        let (_, body) = send(
            test_app(users, MockHealthRepository::new()),
            get_as("/api/auth/me", &token_for(id, Role::Client)),
        )
        .await;

        assert_eq!(body["role"], "admin");
    }

    #[tokio::test]
    async fn me_returns_401_without_token() {
        // mock sans expect_... : le test échoue si la base est interrogée
        let (status, body) =
            send(test_app(MockUserRepository::new(), MockHealthRepository::new()), get("/api/auth/me")).await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
        assert_eq!(body["code"], "unauthorized");
    }

    #[tokio::test]
    async fn me_returns_401_when_user_no_longer_exists() {
        // compte supprimé : AuthUser ne trouve plus son rôle -> 401 avant même le handler
        let mut users = MockUserRepository::new();
        users.expect_find_role_by_id().returning(|_| Ok(None));

        let (status, body) = send(
            test_app(users, MockHealthRepository::new()),
            get_as("/api/auth/me", &token_for(Uuid::now_v7(), Role::Client)),
        )
        .await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
        assert_eq!(body["code"], "unauthorized");
    }

    #[tokio::test]
    async fn me_returns_500_on_db_error() {
        let mut users = users_with_role(Role::Client);
        users.expect_find_by_id().returning(|_| Err(sqlx::Error::PoolTimedOut));

        let (status, _) = send(
            test_app(users, MockHealthRepository::new()),
            get_as("/api/auth/me", &token_for(Uuid::now_v7(), Role::Client)),
        )
        .await;

        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
    }
}
