use argon2::password_hash::rand_core::{OsRng, RngCore};
use axum::{extract::State, http::StatusCode, routing::{get, patch, post}, Json, Router};
use chrono::{Duration, Utc};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::dtos::login_request::LoginRequest;
use crate::dtos::login_response::LoginResponse;
use crate::dtos::me_response::MeResponse;
use crate::dtos::register_request::{RegisterRequest, ResendVerificationRequest, VerifyEmailRequest};
use crate::dtos::password_request::{
    check_new_password, normalize_and_check_email, ChangePasswordRequest, ForgotPasswordRequest,
    ResetPasswordRequest,
};
use crate::errors::AppError;
use crate::extractors::{auth_user::AuthUser, json::AppJson};
use crate::models::role::Role;
use crate::repositories::user_repository::NewUser;
use crate::services::notification_service;
use crate::state::AppState;
use crate::utils::{
    jwt::create_token,
    password::{hash_password, verify_password},
};

const RESET_CODE_TTL_MINUTES: i64 = 15;
const EMAIL_VERIFICATION_TTL_HOURS: i64 = 24;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/auth/login", post(login))
        .route("/auth/register", post(register))
        .route("/auth/verify-email", post(verify_email))
        .route("/auth/resend-verification", post(resend_verification))
        .route("/auth/me", get(me))
        .route("/auth/forgot-password", post(forgot_password))
        .route("/auth/reset-password", post(reset_password))
        .route("/auth/password", patch(change_password))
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

    // mot de passe correct mais inscription pas encore confirmée : on le dit (pas de fuite,
    // seul le titulaire du mot de passe voit ce message)
    if !user.email_verified {
        return Err(AppError::EmailNotVerified);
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

/// Inscription publique d'un client. Le compte est créé « non confirmé » et un lien de
/// confirmation est envoyé par e-mail ; la connexion est refusée tant qu'il n'a pas été suivi.
async fn register(
    State(state): State<AppState>,
    AppJson(payload): AppJson<RegisterRequest>,
) -> Result<(StatusCode, Json<Value>), AppError> {
    let request = payload.normalized_and_validated()?; // champs vides, email invalide... -> 422

    let token = generate_verification_token();
    let expires_at = Utc::now() + Duration::hours(EMAIL_VERIFICATION_TTL_HOURS);

    let user = state
        .users
        .create_unverified_user(
            NewUser {
                id: Uuid::now_v7(),
                first_name: request.first_name,
                last_name: request.last_name,
                email: request.email,
                password_hash: hash_password(&request.password)?, // jamais stocké en clair
                birth_date: request.birth_date,
                role: Role::Client, // une inscription publique ne crée jamais de personnel
            },
            &hash_token(&token),
            expires_at,
        )
        .await?
        .ok_or_else(|| AppError::Conflict("Un compte existe déjà avec cet email".into()))?;

    // compte créé même si l'envoi échoue : l'utilisateur pourra redemander le lien
    if let Err(err) = notification_service::send_email_verification_email(
        &state,
        &user.email,
        &user.first_name,
        &user.last_name,
        &token,
    )
    .await
    {
        tracing::error!("Erreur envoi email de confirmation vers {}: {err}", user.email);
    }

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "message": "Compte créé. Un e-mail de confirmation vient de vous être envoyé : cliquez sur le lien qu'il contient pour activer votre compte."
        })),
    ))
}

/// Suit le lien reçu par e-mail : confirme l'adresse si le jeton est valide.
async fn verify_email(
    State(state): State<AppState>,
    AppJson(payload): AppJson<VerifyEmailRequest>,
) -> Result<Json<Value>, AppError> {
    let token = payload.token.trim();
    if token.is_empty() {
        return Err(AppError::Validation("Le lien de confirmation est incomplet".into()));
    }

    state
        .users
        .verify_email(&hash_token(token))
        .await?
        .ok_or_else(|| {
            AppError::BadRequest("Lien de confirmation invalide ou expiré".into())
        })?;

    Ok(Json(json!({
        "message": "Adresse e-mail confirmée. Vous pouvez maintenant vous connecter."
    })))
}

/// Renvoie un nouveau lien de confirmation (l'ancien n'est plus valable).
async fn resend_verification(
    State(state): State<AppState>,
    AppJson(payload): AppJson<ResendVerificationRequest>,
) -> Result<Json<Value>, AppError> {
    let email = normalize_and_check_email(&payload.email)?;

    let token = generate_verification_token();
    let expires_at = Utc::now() + Duration::hours(EMAIL_VERIFICATION_TTL_HOURS);

    // None : email inconnu ou déjà confirmé -> rien à envoyer
    if let Some(user) = state
        .users
        .refresh_email_verification(&email, &hash_token(&token), expires_at)
        .await?
    {
        if let Err(err) = notification_service::send_email_verification_email(
            &state,
            &user.email,
            &user.first_name,
            &user.last_name,
            &token,
        )
        .await
        {
            tracing::error!("Erreur envoi email de confirmation vers {}: {err}", user.email);
        }
    }

    // Réponse identique dans tous les cas pour éviter l'énumération des comptes.
    Ok(Json(json!({
        "message": "Si un compte non confirmé existe avec cet e-mail, un nouveau lien vient d'être envoyé."
    })))
}

/// Jeton aléatoire de 32 octets (64 caractères hexadécimaux) placé dans le lien de confirmation.
fn generate_verification_token() -> String {
    let mut bytes = [0u8; 32];
    OsRng.fill_bytes(&mut bytes);
    hex::encode(bytes)
}

/// Seul ce hash est stocké en base : une fuite de la base ne donne pas de lien utilisable.
fn hash_token(token: &str) -> String {
    hex::encode(Sha256::digest(token.as_bytes()))
}

fn hash_reset_code(code: &str) -> String {
    hex::encode(Sha256::digest(code.trim().as_bytes()))
}

fn generate_reset_code() -> String {
    // Rejet modulo pour une distribution uniforme sur 0..1_000_000
    let limit = u32::MAX - (u32::MAX % 1_000_000);
    loop {
        let val = OsRng.next_u32();
        if val < limit {
            return format!("{:06}", val % 1_000_000);
        }
    }
}

/// Flux déconnecté (depuis /login) — étape 1 : génère un code à 6 chiffres et l'envoie par e-mail.
async fn forgot_password(
    State(state): State<AppState>,
    AppJson(payload): AppJson<ForgotPasswordRequest>,
) -> Result<Json<Value>, AppError> {
    let email = normalize_and_check_email(&payload.email)?;

    if let Some(user) = state.users.find_by_email(&email).await? {
        let code = generate_reset_code();
        let code_hash = hash_reset_code(&code);
        let expires_at = Utc::now() + Duration::minutes(RESET_CODE_TTL_MINUTES);

        state
            .password_resets
            .create_code(user.id, &code_hash, expires_at)
            .await?;

        if let Err(err) = notification_service::send_password_reset_code_email(
            &state,
            &user.email,
            &user.first_name,
            &user.last_name,
            &code,
        )
        .await
        {
            tracing::error!("Erreur envoi email code réinitialisation vers {}: {err}", user.email);
        }
    }

    // Réponse identique que l'adresse existe ou non pour éviter l'énumération des comptes.
    Ok(Json(json!({
        "message": "Si un compte existe avec cet e-mail, un code de vérification vient d'être envoyé."
    })))
}

/// Flux déconnecté — étape 2 : vérifie le code reçu par e-mail et met à jour le mot de passe.
async fn reset_password(
    State(state): State<AppState>,
    AppJson(payload): AppJson<ResetPasswordRequest>,
) -> Result<Json<Value>, AppError> {
    let email = normalize_and_check_email(&payload.email)?;
    let code = payload.code.trim();
    if code.is_empty() {
        return Err(AppError::Validation("Le code de vérification est obligatoire".into()));
    }
    check_new_password(&payload.new_password)?;

    let user = state
        .users
        .find_by_email(&email)
        .await?
        .ok_or_else(|| AppError::BadRequest("Code invalide ou expiré".into()))?;

    let code_hash = hash_reset_code(code);
    let consumed = state
        .password_resets
        .consume_valid_code(user.id, &code_hash)
        .await?;

    if !consumed {
        return Err(AppError::BadRequest("Code invalide ou expiré".into()));
    }

    let new_hash = hash_password(&payload.new_password)?;
    state.users.update_password(user.id, &new_hash).await?;

    Ok(Json(json!({
        "message": "Mot de passe modifié avec succès. Vous pouvez maintenant vous connecter."
    })))
}

/// Flux connecté (depuis le dashboard client) : modifie le mot de passe après vérification de l'actuel.
async fn change_password(
    State(state): State<AppState>,
    auth: AuthUser,
    AppJson(payload): AppJson<ChangePasswordRequest>,
) -> Result<Json<Value>, AppError> {
    if payload.current_password.is_empty() {
        return Err(AppError::Validation("Le mot de passe actuel est obligatoire".into()));
    }
    check_new_password(&payload.new_password)?;

    let current_hash = state
        .users
        .find_password_hash_by_id(auth.id)
        .await?
        .ok_or_else(|| AppError::Unauthorized("Utilisateur introuvable".into()))?;

    if !verify_password(&payload.current_password, &current_hash) {
        return Err(AppError::BadRequest("Mot de passe actuel incorrect".into()));
    }

    let new_hash = hash_password(&payload.new_password)?;
    state.users.update_password(auth.id, &new_hash).await?;

    Ok(Json(json!({
        "message": "Mot de passe modifié avec succès."
    })))
}

#[cfg(test)]
mod tests {
    use axum::{body::Body, http::{Request, StatusCode}};
    use mockall::predicate::eq;
    use serde_json::json;
    use uuid::Uuid;

    use crate::models::role::Role;
    use crate::repositories::health_repository::MockHealthRepository;
    use crate::repositories::notification_repository::MockNotificationRepository;
    use crate::repositories::password_reset_repository::MockPasswordResetRepository;
    use crate::repositories::user_repository::{MockUserRepository, NewUser, UserCredentials};
    use crate::services::email_service::MockEmailService;
    use crate::dtos::user_response::UserResponse;
    use crate::test_utils::{
        get, get_as, patch_json_as, post_json, send, test_app, test_app_with_all_services,
        test_app_with_services, test_config, token_for, users_with_role,
    };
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
                    email_verified: true,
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
                    email_verified: true,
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
                email_verified: true,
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

    // ---------- Mot de passe oublié / réinitialisation / modification ----------

    #[tokio::test]
    async fn forgot_password_sends_code_when_user_exists() {
        let id = Uuid::now_v7();
        let mut users = MockUserRepository::new();
        users
            .expect_find_by_email()
            .with(eq("jane@kineline.be"))
            .returning(move |_| Ok(Some(db_user(id, "client"))));

        let mut resets = MockPasswordResetRepository::new();
        resets
            .expect_create_code()
            .withf(move |uid, hash, _| *uid == id && hash.len() == 64)
            .times(1)
            .returning(|_, _, _| Ok(()));

        let mut email = MockEmailService::new();
        email
            .expect_send_email()
            .withf(|to, _, subject, text, html| {
                to == "jane@kineline.be"
                    && subject.contains("réinitialisation")
                    && text.contains("Code de vérification")
                    && html.contains("cid:kineline-logo")
            })
            .times(1)
            .returning(|_, _, _, _, _| Ok(()));

        let app = test_app_with_all_services(
            users,
            MockHealthRepository::new(),
            MockNotificationRepository::new(),
            resets,
            email,
        );
        let (status, _) = send(
            app,
            post_json("/api/auth/forgot-password", json!({ "email": "  Jane@KineLine.BE " })),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
    }

    #[tokio::test]
    async fn forgot_password_returns_200_even_for_unknown_email() {
        let mut users = MockUserRepository::new();
        users
            .expect_find_by_email()
            .with(eq("unknown@kineline.be"))
            .returning(|_| Ok(None));

        let app = test_app(users, MockHealthRepository::new());
        let (status, _) = send(
            app,
            post_json("/api/auth/forgot-password", json!({ "email": "unknown@kineline.be" })),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
    }

    #[tokio::test]
    async fn reset_password_updates_password_when_code_is_valid() {
        let id = Uuid::now_v7();
        let expected_hash = super::hash_reset_code("123456");

        let mut users = MockUserRepository::new();
        users
            .expect_find_by_email()
            .with(eq("jane@kineline.be"))
            .returning(move |_| Ok(Some(db_user(id, "client"))));
        users
            .expect_update_password()
            .withf(move |uid, new_hash| *uid == id && new_hash.starts_with("$argon2"))
            .times(1)
            .returning(|_, _| Ok(true));

        let mut resets = MockPasswordResetRepository::new();
        resets
            .expect_consume_valid_code()
            .with(eq(id), eq(expected_hash))
            .times(1)
            .returning(|_, _| Ok(true));

        let app = test_app_with_all_services(
            users,
            MockHealthRepository::new(),
            MockNotificationRepository::new(),
            resets,
            MockEmailService::new(),
        );
        let (status, _) = send(
            app,
            post_json(
                "/api/auth/reset-password",
                json!({
                    "email": "jane@kineline.be",
                    "code": "123456",
                    "new_password": "nouveau_mot_de_passe"
                }),
            ),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
    }

    #[tokio::test]
    async fn reset_password_returns_400_on_invalid_or_expired_code() {
        let id = Uuid::now_v7();
        let mut users = MockUserRepository::new();
        users
            .expect_find_by_email()
            .with(eq("jane@kineline.be"))
            .returning(move |_| Ok(Some(db_user(id, "client"))));

        let mut resets = MockPasswordResetRepository::new();
        resets
            .expect_consume_valid_code()
            .returning(|_, _| Ok(false));

        let app = test_app_with_all_services(
            users,
            MockHealthRepository::new(),
            MockNotificationRepository::new(),
            resets,
            MockEmailService::new(),
        );
        let (status, body) = send(
            app,
            post_json(
                "/api/auth/reset-password",
                json!({
                    "email": "jane@kineline.be",
                    "code": "000000",
                    "new_password": "nouveau_mot_de_passe"
                }),
            ),
        )
        .await;

        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert_eq!(body["code"], "bad_request");
    }

    #[tokio::test]
    async fn change_password_requires_authentication() {
        let (status, _) = send(
            test_app(MockUserRepository::new(), MockHealthRepository::new()),
            Request::patch("/api/auth/password")
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({ "current_password": "old", "new_password": "new_password_123" }).to_string(),
                ))
                .unwrap(),
        )
        .await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn change_password_rejects_wrong_current_password() {
        let id = Uuid::now_v7();
        let old_hash = hash_password("bon_mot_de_passe").unwrap();
        let mut users = users_with_role(Role::Client);
        users
            .expect_find_password_hash_by_id()
            .with(eq(id))
            .returning(move |_| Ok(Some(old_hash.clone())));

        let app = test_app(users, MockHealthRepository::new());
        let (status, body) = send(
            app,
            patch_json_as(
                "/api/auth/password",
                json!({ "current_password": "mauvais", "new_password": "nouveau_mot_de_passe" }),
                &token_for(id, Role::Client),
            ),
        )
        .await;

        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert_eq!(body["code"], "bad_request");
    }

    #[tokio::test]
    async fn change_password_updates_hash_when_current_password_matches() {
        let id = Uuid::now_v7();
        let old_hash = hash_password("ancien_mot_de_passe").unwrap();
        let mut users = users_with_role(Role::Client);
        users
            .expect_find_password_hash_by_id()
            .with(eq(id))
            .returning(move |_| Ok(Some(old_hash.clone())));
        users
            .expect_update_password()
            .withf(move |uid, new_hash| *uid == id && new_hash.starts_with("$argon2"))
            .times(1)
            .returning(|_, _| Ok(true));

        let app = test_app(users, MockHealthRepository::new());
        let (status, _) = send(
            app,
            patch_json_as(
                "/api/auth/password",
                json!({
                    "current_password": "ancien_mot_de_passe",
                    "new_password": "nouveau_mot_de_passe"
                }),
                &token_for(id, Role::Client),
            ),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
    }
    // ---------- Inscription / confirmation de l'e-mail ----------

    fn register_body() -> serde_json::Value {
        json!({
            "first_name": " Jane ",
            "last_name": "Doe",
            "email": " Jane@KineLine.BE ",
            "birth_date": "2000-01-01",
            "password": "motdepasse",
        })
    }

    fn created_from(user: &NewUser) -> UserResponse {
        UserResponse {
            id: user.id,
            first_name: user.first_name.clone(),
            last_name: user.last_name.clone(),
            email: user.email.clone(),
            birth_date: user.birth_date,
            role: user.role.as_str().into(),
        }
    }

    #[tokio::test]
    async fn register_creates_unverified_client_and_sends_link() {
        let mut users = MockUserRepository::new();
        users
            .expect_create_unverified_user()
            .withf(|user, token_hash, _| {
                user.first_name == "Jane"
                    && user.email == "jane@kineline.be"
                    && user.role == Role::Client
                    && user.password_hash.starts_with("$argon2")
                    && token_hash.len() == 64
            })
            .times(1)
            .returning(|user, _, _| Ok(Some(created_from(&user))));

        let mut email = MockEmailService::new();
        email
            .expect_send_email()
            .withf(|to, _, subject, text, html| {
                to == "jane@kineline.be"
                    && subject.contains("Confirmez")
                    && text.contains("/confirmer-email?token=")
                    && html.contains("/confirmer-email?token=")
            })
            .times(1)
            .returning(|_, _, _, _, _| Ok(()));

        let app = test_app_with_services(
            users,
            MockHealthRepository::new(),
            MockNotificationRepository::new(),
            email,
        );
        let (status, body) = send(app, post_json("/api/auth/register", register_body())).await;

        assert_eq!(status, StatusCode::CREATED);
        assert!(body["message"].as_str().unwrap().contains("confirmation"));
    }

    #[tokio::test]
    async fn register_sends_the_token_whose_hash_is_stored() {
        use std::sync::{Arc, Mutex};
        let stored = Arc::new(Mutex::new(String::new()));
        let stored_in_repo = stored.clone();

        let mut users = MockUserRepository::new();
        users.expect_create_unverified_user().returning(move |user, hash, _| {
            *stored_in_repo.lock().unwrap() = hash.to_owned();
            Ok(Some(created_from(&user)))
        });

        let sent = Arc::new(Mutex::new(String::new()));
        let sent_in_mail = sent.clone();
        let mut email = MockEmailService::new();
        email.expect_send_email().returning(move |_, _, _, text, _| {
            *sent_in_mail.lock().unwrap() = text.to_owned();
            Ok(())
        });

        let app = test_app_with_services(
            users,
            MockHealthRepository::new(),
            MockNotificationRepository::new(),
            email,
        );
        send(app, post_json("/api/auth/register", register_body())).await;

        let text = sent.lock().unwrap().clone();
        let token: String = text
            .split("token=")
            .nth(1)
            .unwrap()
            .chars()
            .take_while(|c| c.is_ascii_hexdigit())
            .collect();
        assert_eq!(token.len(), 64);
        assert_eq!(super::hash_token(&token), *stored.lock().unwrap());
    }

    #[tokio::test]
    async fn register_returns_409_when_email_is_taken() {
        let mut users = MockUserRepository::new();
        users.expect_create_unverified_user().returning(|_, _, _| Ok(None));

        // aucun e-mail ne doit partir (MockEmailService sans expect)
        let (status, body) = send(
            test_app(users, MockHealthRepository::new()),
            post_json("/api/auth/register", register_body()),
        )
        .await;

        assert_eq!(status, StatusCode::CONFLICT);
        assert_eq!(body["code"], "conflict");
    }

    #[tokio::test]
    async fn register_returns_422_on_invalid_fields() {
        let mut body = register_body();
        body["password"] = json!("court");

        let (status, body) = send(
            test_app(MockUserRepository::new(), MockHealthRepository::new()),
            post_json("/api/auth/register", body),
        )
        .await;

        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body["code"], "validation_error");
    }

    #[tokio::test]
    async fn register_still_returns_201_when_email_sending_fails() {
        let mut users = MockUserRepository::new();
        users
            .expect_create_unverified_user()
            .returning(|user, _, _| Ok(Some(created_from(&user))));
        let mut email = MockEmailService::new();
        email
            .expect_send_email()
            .returning(|_, _, _, _, _| Err(anyhow::anyhow!("mailjet down")));

        let app = test_app_with_services(
            users,
            MockHealthRepository::new(),
            MockNotificationRepository::new(),
            email,
        );
        let (status, _) = send(app, post_json("/api/auth/register", register_body())).await;

        assert_eq!(status, StatusCode::CREATED);
    }

    #[tokio::test]
    async fn verify_email_confirms_account_when_token_is_valid() {
        let mut users = MockUserRepository::new();
        users
            .expect_verify_email()
            .with(eq(super::hash_token("abc123")))
            .times(1)
            .returning(|_| Ok(Some(Uuid::now_v7())));

        let (status, _) = send(
            test_app(users, MockHealthRepository::new()),
            post_json("/api/auth/verify-email", json!({ "token": "abc123" })),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
    }

    #[tokio::test]
    async fn verify_email_returns_400_on_invalid_or_expired_token() {
        let mut users = MockUserRepository::new();
        users.expect_verify_email().returning(|_| Ok(None));

        let (status, body) = send(
            test_app(users, MockHealthRepository::new()),
            post_json("/api/auth/verify-email", json!({ "token": "inconnu" })),
        )
        .await;

        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert_eq!(body["code"], "bad_request");
    }

    #[tokio::test]
    async fn verify_email_returns_422_on_empty_token() {
        let (status, _) = send(
            test_app(MockUserRepository::new(), MockHealthRepository::new()),
            post_json("/api/auth/verify-email", json!({ "token": "  " })),
        )
        .await;

        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    }

    #[tokio::test]
    async fn resend_verification_sends_new_link_for_unverified_account() {
        let id = Uuid::now_v7();
        let mut users = MockUserRepository::new();
        users
            .expect_refresh_email_verification()
            .withf(|email, hash, _| email == "jane@kineline.be" && hash.len() == 64)
            .times(1)
            .returning(move |_, _, _| Ok(Some(db_user(id, "client"))));
        let mut email = MockEmailService::new();
        email.expect_send_email().times(1).returning(|_, _, _, _, _| Ok(()));

        let app = test_app_with_services(
            users,
            MockHealthRepository::new(),
            MockNotificationRepository::new(),
            email,
        );
        let (status, _) = send(
            app,
            post_json("/api/auth/resend-verification", json!({ "email": "Jane@KineLine.be" })),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
    }

    #[tokio::test]
    async fn resend_verification_returns_200_for_unknown_or_verified_email() {
        let mut users = MockUserRepository::new();
        users.expect_refresh_email_verification().returning(|_, _, _| Ok(None));

        // aucun e-mail envoyé, même réponse
        let (status, _) = send(
            test_app(users, MockHealthRepository::new()),
            post_json("/api/auth/resend-verification", json!({ "email": "x@kineline.be" })),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
    }

    #[tokio::test]
    async fn login_returns_403_when_email_not_verified() {
        let hash = hash_password(PASSWORD).unwrap();
        let mut users = MockUserRepository::new();
        users.expect_find_credentials_by_email().returning(move |_| {
            Ok(Some(UserCredentials {
                id: Uuid::now_v7(),
                password_hash: hash.clone(),
                role: "client".into(),
                email_verified: false,
            }))
        });

        let (status, body) = send(test_app(users, MockHealthRepository::new()), login(EMAIL, PASSWORD)).await;

        assert_eq!(status, StatusCode::FORBIDDEN);
        assert_eq!(body["code"], "email_not_verified");
        assert!(body.get("token").is_none());
    }

    #[tokio::test]
    async fn login_returns_401_not_403_on_wrong_password_for_unverified_account() {
        // on ne révèle pas qu'un compte non confirmé existe à quelqu'un qui n'a pas le mot de passe
        let hash = hash_password(PASSWORD).unwrap();
        let mut users = MockUserRepository::new();
        users.expect_find_credentials_by_email().returning(move |_| {
            Ok(Some(UserCredentials {
                id: Uuid::now_v7(),
                password_hash: hash.clone(),
                role: "client".into(),
                email_verified: false,
            }))
        });

        let (status, _) = send(test_app(users, MockHealthRepository::new()), login(EMAIL, "wrong")).await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }
}
