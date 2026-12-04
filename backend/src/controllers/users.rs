use axum::{extract::State, http::StatusCode, routing::{get, patch}, Json, Router};
use serde::Deserialize;
use uuid::Uuid;

use crate::dtos::create_staff_request::CreateStaffRequest;
use crate::dtos::update_role_request::UpdateRoleRequest;
use crate::dtos::user_response::UserResponse;
use crate::errors::AppError;
use crate::extractors::{auth_user::AuthUser, json::{AppJson, AppPath, AppQuery}};
use crate::models::role::Role;
use crate::repositories::user_repository::NewUser;
use crate::state::AppState;
use crate::utils::password::hash_password;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/users", get(get_users).post(create_staff))
        .route("/clients", get(get_clients))
        .route("/users/:id", get(get_user))
        .route("/users/:id/role", patch(update_user_role))
}

/// Paramètres de `GET /users`.
#[derive(Deserialize)]
struct UsersQuery {
    /// Rôles à afficher, séparés par des virgules : `?roles=student,admin`.
    /// Absent -> le personnel (étudiants et admins) ; vide (`?roles=`) -> aucun compte.
    roles: Option<String>,
}

/// Rôles affichés quand `?roles=` est absent : le personnel.
const DEFAULT_ROLES: [Role; 2] = [Role::Student, Role::Admin];

/// `"client,admin"` -> `[Client, Admin]`. Un rôle inconnu -> 400.
fn parse_roles(roles: Option<&str>) -> Result<Vec<Role>, AppError> {
    let Some(roles) = roles else {
        return Ok(DEFAULT_ROLES.to_vec());
    };
    roles
        .split(',')
        .map(str::trim)
        .filter(|role| !role.is_empty())
        .map(|role| {
            role.parse::<Role>()
                .map_err(|_| AppError::BadRequest(format!("Rôle inconnu : {role}")))
        })
        .collect() // Vec<Result<Role>> -> Result<Vec<Role>> : s'arrête à la première erreur
}

/// Les comptes, admin uniquement, filtrés par rôle : le personnel par défaut,
/// `?roles=client,student,admin` pour tout le monde.
async fn get_users(
    State(state): State<AppState>,
    auth: AuthUser, // 401 si pas de token valide
    AppQuery(query): AppQuery<UsersQuery>,
) -> Result<Json<Vec<UserResponse>>, AppError> {
    auth.require_min_role(Role::Admin)?; // 403 sinon (avant de regarder les paramètres)
    let roles = parse_roles(query.roles.as_deref())?; // rôle inconnu -> 400

    let users = state.users.find_by_roles(roles).await?; // erreur base -> 500
    Ok(Json(users))
}

/// Crée un compte du personnel (étudiant ou admin) : admin uniquement.
/// Les clients ne sont jamais créés ici (ils s'inscriront eux-mêmes).
async fn create_staff(
    State(state): State<AppState>,
    auth: AuthUser,
    AppJson(payload): AppJson<CreateStaffRequest>, // champ manquant, mauvaise date, "client" -> 422
) -> Result<(StatusCode, Json<UserResponse>), AppError> {
    auth.require_min_role(Role::Admin)?;
    let request = payload.normalized_and_validated()?; // champs vides, email invalide... -> 422

    let user = state
        .users
        .create_user(NewUser {
            id: Uuid::now_v7(),
            first_name: request.first_name,
            last_name: request.last_name,
            email: request.email,
            password_hash: hash_password(&request.password)?, // jamais stocké en clair
            birth_date: request.birth_date,
            role: request.role.into(),
        })
        .await?
        .ok_or_else(|| AppError::Conflict("Un compte existe déjà avec cet email".into()))?;

    // 201 Created : une ressource a été créée
    Ok((StatusCode::CREATED, Json(user)))
}

/// Les clients, pour le personnel (étudiant minimum) : activer un abonnement, prendre les présences...
async fn get_clients(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<Vec<UserResponse>>, AppError> {
    auth.require_min_role(Role::Student)?; // un client ne voit pas les autres clients

    let clients = state.users.find_by_roles(vec![Role::Client]).await?;
    Ok(Json(clients))
}

/// Un utilisateur: l'admin, ou l'utilisateur lui-même.
async fn get_user(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>, // 400 si l'id n'est pas un UUID
) -> Result<Json<UserResponse>, AppError> {
    // vérifié AVANT la lecture en base : un client ne peut pas savoir si un autre id existe
    auth.require_self_or_min_role(id, Role::Admin)?;

    let user = state
        .users
        .find_by_id(id)
        .await?
        .ok_or_else(|| AppError::NotFound("Utilisateur introuvable".into()))?;

    Ok(Json(user))
}

/// Fait passer un membre du personnel d'étudiant à admin ou inversement : admin uniquement.
/// - un client ne change jamais de rôle (404 : il n'est pas dans le personnel) ;
/// - jamais sur son propre compte (sinon le dernier admin pourrait se rétrograder).
async fn update_user_role(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>,
    AppJson(payload): AppJson<UpdateRoleRequest>, // body en DERNIER ; rôle inconnu ou "client" -> 422
) -> Result<Json<UserResponse>, AppError> {
    auth.require_min_role(Role::Admin)?;
    if auth.id == id {
        return Err(AppError::Forbidden);
    }

    let user = state
        .users
        .update_staff_role(id, payload.role)
        .await?
        .ok_or_else(|| AppError::NotFound("Membre du personnel introuvable".into()))?;

    Ok(Json(user))
}

#[cfg(test)]
mod tests {
    use axum::{body::Body, http::{Request, StatusCode}};
    use chrono::NaiveDate;
    use mockall::predicate::eq;
    use uuid::Uuid;

    use crate::dtos::user_response::UserResponse;
    use crate::models::role::{Role, StaffRole};
    use crate::repositories::health_repository::MockHealthRepository;
    use crate::repositories::user_repository::MockUserRepository;
    use crate::test_utils::{get, get_as, patch_json_as, post_json, post_json_as, send, test_app, token_for, users_with_role};

    fn user(id: Uuid, email: &str) -> UserResponse {
        UserResponse {
            id,
            first_name: "Jane".into(),
            last_name: "Doe".into(),
            email: email.into(),
            birth_date: NaiveDate::from_ymd_opt(2000, 1, 1).unwrap(),
            role: "client".into(),
        }
    }

    fn admin_token() -> String {
        token_for(Uuid::now_v7(), Role::Admin)
    }

    // ---------- GET /users ----------

    #[tokio::test]
    async fn get_users_returns_staff_by_default() {
        let (id1, id2) = (Uuid::now_v7(), Uuid::now_v7());
        let mut users = users_with_role(Role::Admin);
        users
            .expect_find_by_roles()
            .with(eq(vec![Role::Student, Role::Admin]))
            .times(1)
            .returning(move |_| Ok(vec![user(id1, "a@kineline.be"), user(id2, "b@kineline.be")]));

        let (status, body) =
            send(test_app(users, MockHealthRepository::new()), get_as("/api/users", &admin_token())).await;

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
        let mut users = users_with_role(Role::Admin);
        users.expect_find_by_roles().returning(|_| Ok(vec![]));

        let (status, body) =
            send(test_app(users, MockHealthRepository::new()), get_as("/api/users", &admin_token())).await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body, serde_json::json!([]));
    }

    #[tokio::test]
    async fn get_users_returns_500_on_db_error() {
        let mut users = users_with_role(Role::Admin);
        users.expect_find_by_roles().returning(|_| Err(sqlx::Error::PoolTimedOut));

        let (status, body) =
            send(test_app(users, MockHealthRepository::new()), get_as("/api/users", &admin_token())).await;

        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(body["code"], "internal_error");
    }

    #[tokio::test]
    async fn get_users_returns_401_without_token() {
        // mock sans expect_... : le test échoue si la base est interrogée
        let (status, body) =
            send(test_app(MockUserRepository::new(), MockHealthRepository::new()), get("/api/users")).await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
        assert_eq!(body["code"], "unauthorized");
    }

    #[tokio::test]
    async fn get_users_returns_403_for_client_and_student() {
        for role in [Role::Client, Role::Student] {
            let token = token_for(Uuid::now_v7(), role);
            let (status, body) = send(
                test_app(users_with_role(role), MockHealthRepository::new()),
                get_as("/api/users", &token),
            )
            .await;

            assert_eq!(status, StatusCode::FORBIDDEN, "role {role}");
            assert_eq!(body["code"], "forbidden");
        }
    }

    #[tokio::test]
    async fn get_users_filters_on_the_requested_roles() {
        for (query, roles) in [
            ("client,student,admin", vec![Role::Client, Role::Student, Role::Admin]),
            ("client", vec![Role::Client]),
            ("admin,client", vec![Role::Admin, Role::Client]),
            (" student , admin ", vec![Role::Student, Role::Admin]), // espaces ignorés
        ] {
            let mut users = users_with_role(Role::Admin);
            users
                .expect_find_by_roles()
                .with(eq(roles))
                .times(1)
                .returning(|_| Ok(vec![]));

            let (status, _) = send(
                test_app(users, MockHealthRepository::new()),
                get_as(&format!("/api/users?roles={}", query.replace(' ', "%20")), &admin_token()),
            )
            .await;

            assert_eq!(status, StatusCode::OK, "roles={query}");
        }
    }

    #[tokio::test]
    async fn get_users_with_empty_roles_returns_nobody() {
        let mut users = users_with_role(Role::Admin);
        users
            .expect_find_by_roles()
            .with(eq(Vec::<Role>::new()))
            .times(1)
            .returning(|_| Ok(vec![]));

        let (status, body) =
            send(test_app(users, MockHealthRepository::new()), get_as("/api/users?roles=", &admin_token())).await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body, serde_json::json!([]));
    }

    #[tokio::test]
    async fn get_users_returns_400_on_unknown_role() {
        // pas d'expect_find_by_roles : la base n'est pas interrogée
        let (status, body) = send(
            test_app(users_with_role(Role::Admin), MockHealthRepository::new()),
            get_as("/api/users?roles=student,user", &admin_token()),
        )
        .await;

        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert_eq!(body["code"], "bad_request");
        assert_eq!(body["message"], "Rôle inconnu : user");
    }

    #[tokio::test]
    async fn student_cannot_list_users_even_with_roles() {
        let (status, _) = send(
            test_app(users_with_role(Role::Student), MockHealthRepository::new()),
            get_as("/api/users?roles=client", &token_for(Uuid::now_v7(), Role::Student)),
        )
        .await;

        assert_eq!(status, StatusCode::FORBIDDEN);
    }

    // ---------- GET /clients ----------

    #[tokio::test]
    async fn student_and_admin_can_list_clients() {
        for role in [Role::Student, Role::Admin] {
            let mut users = users_with_role(role);
            users
                .expect_find_by_roles()
                .with(eq(vec![Role::Client]))
                .times(1)
                .returning(|_| Ok(vec![user(Uuid::now_v7(), "client@kineline.be")]));

            let (status, body) = send(
                test_app(users, MockHealthRepository::new()),
                get_as("/api/clients", &token_for(Uuid::now_v7(), role)),
            )
            .await;

            assert_eq!(status, StatusCode::OK, "role {role}");
            assert_eq!(body[0]["email"], "client@kineline.be");
            assert!(body[0].get("password_hash").is_none());
        }
    }

    #[tokio::test]
    async fn client_cannot_list_clients() {
        let (status, body) = send(
            test_app(users_with_role(Role::Client), MockHealthRepository::new()),
            get_as("/api/clients", &token_for(Uuid::now_v7(), Role::Client)),
        )
        .await;

        assert_eq!(status, StatusCode::FORBIDDEN);
        assert_eq!(body["code"], "forbidden");
    }

    #[tokio::test]
    async fn get_clients_returns_401_without_token() {
        let (status, _) =
            send(test_app(MockUserRepository::new(), MockHealthRepository::new()), get("/api/clients")).await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn get_clients_returns_500_on_db_error() {
        let mut users = users_with_role(Role::Student);
        users.expect_find_by_roles().returning(|_| Err(sqlx::Error::PoolTimedOut));

        let (status, _) = send(
            test_app(users, MockHealthRepository::new()),
            get_as("/api/clients", &token_for(Uuid::now_v7(), Role::Student)),
        )
        .await;

        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
    }

    // ---------- POST /users (créer un compte du personnel) ----------

    fn staff_body(role: &str) -> serde_json::Value {
        serde_json::json!({
            "first_name": " Jane ",
            "last_name": "Doe",
            "email": " Jane@KineLine.BE ",
            "birth_date": "1999-05-17",
            "password": "motdepasse",
            "role": role,
        })
    }

    /// Ce que la base renvoie après l'insertion : le compte tel qu'il a été reçu.
    fn created(user: &crate::repositories::user_repository::NewUser) -> UserResponse {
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
    async fn admin_can_create_a_staff_account() {
        for (role, expected) in [("student", Role::Student), ("admin", Role::Admin)] {
            let mut users = users_with_role(Role::Admin);
            users
                .expect_create_user()
                .withf(move |user| {
                    // champs nettoyés, rôle demandé, mot de passe hashé (jamais en clair)
                    user.first_name == "Jane"
                        && user.email == "jane@kineline.be"
                        && user.birth_date == NaiveDate::from_ymd_opt(1999, 5, 17).unwrap()
                        && user.role == expected
                        && user.password_hash != "motdepasse"
                        && crate::utils::password::verify_password("motdepasse", &user.password_hash)
                })
                .times(1)
                .returning(|user| Ok(Some(created(&user))));

            let (status, body) = send(
                test_app(users, MockHealthRepository::new()),
                post_json_as("/api/users", staff_body(role), &admin_token()),
            )
            .await;

            assert_eq!(status, StatusCode::CREATED, "role {role}");
            assert_eq!(body["email"], "jane@kineline.be");
            assert_eq!(body["role"], role);
            assert!(body.get("password_hash").is_none());
            assert!(body.get("password").is_none());
        }
    }

    #[tokio::test]
    async fn create_staff_returns_409_when_email_is_taken() {
        let mut users = users_with_role(Role::Admin);
        users.expect_create_user().returning(|_| Ok(None));

        let (status, body) = send(
            test_app(users, MockHealthRepository::new()),
            post_json_as("/api/users", staff_body("student"), &admin_token()),
        )
        .await;

        assert_eq!(status, StatusCode::CONFLICT);
        assert_eq!(body["code"], "conflict");
        assert_eq!(body["message"], "Un compte existe déjà avec cet email");
    }

    #[tokio::test]
    async fn create_staff_returns_422_on_invalid_fields() {
        // pas d'expect_create_user : rien n'est inséré
        let mut invalid_email = staff_body("student");
        invalid_email["email"] = "pas-un-email".into();
        let mut short_password = staff_body("student");
        short_password["password"] = "court".into();
        let mut missing_name = staff_body("student");
        missing_name.as_object_mut().unwrap().remove("last_name");

        for (body, message) in [
            (invalid_email, Some("Adresse email invalide")),
            (short_password, Some("Le mot de passe doit contenir au moins 8 caractères")),
            (staff_body("client"), None), // on ne crée jamais de client ici
            (missing_name, None),
        ] {
            let (status, response) = send(
                test_app(users_with_role(Role::Admin), MockHealthRepository::new()),
                post_json_as("/api/users", body.clone(), &admin_token()),
            )
            .await;

            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY, "body {body}");
            assert_eq!(response["code"], "validation_error");
            if let Some(message) = message {
                assert_eq!(response["message"], message);
            }
        }
    }

    #[tokio::test]
    async fn client_and_student_cannot_create_a_staff_account() {
        for role in [Role::Client, Role::Student] {
            let (status, body) = send(
                test_app(users_with_role(role), MockHealthRepository::new()),
                post_json_as("/api/users", staff_body("admin"), &token_for(Uuid::now_v7(), role)),
            )
            .await;

            assert_eq!(status, StatusCode::FORBIDDEN, "role {role}");
            assert_eq!(body["code"], "forbidden");
        }
    }

    #[tokio::test]
    async fn create_staff_returns_401_without_token() {
        let (status, _) = send(
            test_app(MockUserRepository::new(), MockHealthRepository::new()),
            post_json("/api/users", staff_body("student")),
        )
        .await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn create_staff_returns_500_on_db_error() {
        let mut users = users_with_role(Role::Admin);
        users.expect_create_user().returning(|_| Err(sqlx::Error::PoolTimedOut));

        let (status, body) = send(
            test_app(users, MockHealthRepository::new()),
            post_json_as("/api/users", staff_body("student"), &admin_token()),
        )
        .await;

        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(body["code"], "internal_error");
    }

    // ---------- GET /users/:id ----------

    #[tokio::test]
    async fn admin_can_get_any_user() {
        let id = Uuid::now_v7();
        let mut users = users_with_role(Role::Admin);
        users
            .expect_find_by_id()
            .with(eq(id))
            .times(1)
            .returning(move |id| Ok(Some(user(id, "jane@kineline.be"))));

        let (status, body) = send(
            test_app(users, MockHealthRepository::new()),
            get_as(&format!("/api/users/{id}"), &admin_token()),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["id"], id.to_string());
        assert_eq!(body["email"], "jane@kineline.be");
    }

    #[tokio::test]
    async fn client_can_get_himself() {
        let id = Uuid::now_v7();
        let mut users = users_with_role(Role::Client);
        users
            .expect_find_by_id()
            .with(eq(id))
            .times(1)
            .returning(move |id| Ok(Some(user(id, "me@kineline.be"))));

        let (status, body) = send(
            test_app(users, MockHealthRepository::new()),
            get_as(&format!("/api/users/{id}"), &token_for(id, Role::Client)),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["id"], id.to_string());
    }

    #[tokio::test]
    async fn client_and_student_cannot_get_another_user() {
        for role in [Role::Client, Role::Student] {
            let token = token_for(Uuid::now_v7(), role);
            let (status, body) = send(
                test_app(users_with_role(role), MockHealthRepository::new()),
                get_as(&format!("/api/users/{}", Uuid::now_v7()), &token),
            )
            .await;

            assert_eq!(status, StatusCode::FORBIDDEN, "role {role}");
            assert_eq!(body["code"], "forbidden");
        }
    }

    #[tokio::test]
    async fn get_user_returns_401_without_token() {
        let (status, _) = send(
            test_app(MockUserRepository::new(), MockHealthRepository::new()),
            get(&format!("/api/users/{}", Uuid::now_v7())),
        )
        .await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn get_user_returns_404_when_missing() {
        let mut users = users_with_role(Role::Admin);
        users.expect_find_by_id().returning(|_| Ok(None));

        let (status, body) = send(
            test_app(users, MockHealthRepository::new()),
            get_as(&format!("/api/users/{}", Uuid::now_v7()), &admin_token()),
        )
        .await;

        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(body["code"], "not_found");
    }

    #[tokio::test]
    async fn get_user_returns_400_on_invalid_uuid() {
        let (status, body) = send(
            test_app(users_with_role(Role::Admin), MockHealthRepository::new()),
            get_as("/api/users/not-a-uuid", &admin_token()),
        )
        .await;

        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert_eq!(body["code"], "bad_request");
    }

    #[tokio::test]
    async fn get_user_returns_500_on_db_error() {
        let mut users = users_with_role(Role::Admin);
        users.expect_find_by_id().returning(|_| Err(sqlx::Error::PoolTimedOut));

        let (status, _) = send(
            test_app(users, MockHealthRepository::new()),
            get_as(&format!("/api/users/{}", Uuid::now_v7()), &admin_token()),
        )
        .await;

        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
    }

    // ---------- PATCH /users/:id/role ----------

    fn role_body(role: &str) -> serde_json::Value {
        serde_json::json!({ "role": role })
    }

    fn with_role(mut user: UserResponse, role: &str) -> UserResponse {
        user.role = role.into();
        user
    }

    #[tokio::test]
    async fn admin_can_change_the_role_of_a_staff_member() {
        let id = Uuid::now_v7();
        let mut users = users_with_role(Role::Admin);
        users
            .expect_update_staff_role()
            .with(eq(id), eq(StaffRole::Student))
            .times(1)
            .returning(|id, _| Ok(Some(with_role(user(id, "jane@kineline.be"), "student"))));

        let (status, body) = send(
            test_app(users, MockHealthRepository::new()),
            patch_json_as(&format!("/api/users/{id}/role"), role_body("student"), &admin_token()),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["id"], id.to_string());
        assert_eq!(body["role"], "student");
        assert!(body.get("password_hash").is_none());
    }

    #[tokio::test]
    async fn admin_can_give_both_staff_roles() {
        for role in [StaffRole::Student, StaffRole::Admin] {
            let role_name = Role::from(role).as_str();
            let mut users = users_with_role(Role::Admin);
            users
                .expect_update_staff_role()
                .with(mockall::predicate::always(), eq(role))
                .times(1)
                .returning(move |id, _| Ok(Some(with_role(user(id, "jane@kineline.be"), role_name))));

            let (status, body) = send(
                test_app(users, MockHealthRepository::new()),
                patch_json_as(
                    &format!("/api/users/{}/role", Uuid::now_v7()),
                    role_body(role_name),
                    &admin_token(),
                ),
            )
            .await;

            assert_eq!(status, StatusCode::OK, "role {role_name}");
            assert_eq!(body["role"], role_name);
        }
    }

    #[tokio::test]
    async fn admin_cannot_change_his_own_role() {
        // pas d'expect_update_staff_role : le test échoue si la base est modifiée
        let id = Uuid::now_v7();
        let (status, body) = send(
            test_app(users_with_role(Role::Admin), MockHealthRepository::new()),
            patch_json_as(&format!("/api/users/{id}/role"), role_body("student"), &token_for(id, Role::Admin)),
        )
        .await;

        assert_eq!(status, StatusCode::FORBIDDEN);
        assert_eq!(body["code"], "forbidden");
    }

    #[tokio::test]
    async fn client_and_student_cannot_change_a_role() {
        for role in [Role::Client, Role::Student] {
            let (status, body) = send(
                test_app(users_with_role(role), MockHealthRepository::new()),
                patch_json_as(
                    &format!("/api/users/{}/role", Uuid::now_v7()),
                    role_body("admin"),
                    &token_for(Uuid::now_v7(), role),
                ),
            )
            .await;

            assert_eq!(status, StatusCode::FORBIDDEN, "role {role}");
            assert_eq!(body["code"], "forbidden");
        }
    }

    #[tokio::test]
    async fn update_role_returns_401_without_token() {
        let request = Request::patch(format!("/api/users/{}/role", Uuid::now_v7()))
            .header("content-type", "application/json")
            .body(Body::from(role_body("admin").to_string()))
            .unwrap();

        let (status, body) =
            send(test_app(MockUserRepository::new(), MockHealthRepository::new()), request).await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
        assert_eq!(body["code"], "unauthorized");
    }

    #[tokio::test]
    async fn update_role_returns_404_for_unknown_user_or_client() {
        // le repository renvoie None dans les deux cas (id inconnu, ou compte client : `role <> 'client'`)
        let mut users = users_with_role(Role::Admin);
        users.expect_update_staff_role().returning(|_, _| Ok(None));

        let (status, body) = send(
            test_app(users, MockHealthRepository::new()),
            patch_json_as(&format!("/api/users/{}/role", Uuid::now_v7()), role_body("student"), &admin_token()),
        )
        .await;

        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(body["code"], "not_found");
        assert_eq!(body["message"], "Membre du personnel introuvable");
    }

    #[tokio::test]
    async fn update_role_returns_422_on_client_or_unknown_role() {
        // pas d'expect_update_staff_role : on ne peut jamais rendre quelqu'un client
        for body in [role_body("client"), role_body("user"), role_body("Admin"), serde_json::json!({})] {
            let (status, response) = send(
                test_app(users_with_role(Role::Admin), MockHealthRepository::new()),
                patch_json_as(&format!("/api/users/{}/role", Uuid::now_v7()), body.clone(), &admin_token()),
            )
            .await;

            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY, "body {body}");
            assert_eq!(response["code"], "validation_error");
        }
    }

    #[tokio::test]
    async fn update_role_returns_400_on_invalid_uuid() {
        let (status, body) = send(
            test_app(users_with_role(Role::Admin), MockHealthRepository::new()),
            patch_json_as("/api/users/not-a-uuid/role", role_body("student"), &admin_token()),
        )
        .await;

        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert_eq!(body["code"], "bad_request");
    }

    #[tokio::test]
    async fn update_role_returns_500_on_db_error() {
        let mut users = users_with_role(Role::Admin);
        users.expect_update_staff_role().returning(|_, _| Err(sqlx::Error::PoolTimedOut));

        let (status, body) = send(
            test_app(users, MockHealthRepository::new()),
            patch_json_as(&format!("/api/users/{}/role", Uuid::now_v7()), role_body("student"), &admin_token()),
        )
        .await;

        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(body["code"], "internal_error");
    }

    // ---------- Validation du token (AuthUser) ----------

    async fn status_with_auth_header(value: &str) -> (StatusCode, serde_json::Value) {
        let request = Request::get("/api/users")
            .header("authorization", value)
            .body(Body::empty())
            .unwrap();
        send(test_app(MockUserRepository::new(), MockHealthRepository::new()), request).await
    }

    #[tokio::test]
    async fn rejects_header_without_bearer_prefix() {
        let (status, body) = status_with_auth_header(&admin_token()).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
        assert_eq!(body["code"], "unauthorized");
    }

    #[tokio::test]
    async fn rejects_garbage_token() {
        let (status, _) = status_with_auth_header("Bearer not.a.jwt").await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn rejects_token_signed_with_another_secret() {
        let mut other = crate::test_utils::test_config();
        other.jwt_secret = "another-secret".into();
        let token = crate::utils::jwt::create_token(Uuid::now_v7(), Role::Admin, &other).unwrap();

        let (status, _) = status_with_auth_header(&format!("Bearer {token}")).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn rejects_expired_token() {
        use jsonwebtoken::{encode, EncodingKey, Header};
        let now = jsonwebtoken::get_current_timestamp();
        let claims = crate::utils::jwt::Claims {
            sub: Uuid::now_v7(),
            role: Role::Admin,
            iat: now - 7200,
            exp: Some(now - 3600), // expiré depuis 1h
        };
        let key = EncodingKey::from_secret(crate::test_utils::TEST_JWT_SECRET.as_bytes()).unwrap();
        let token = encode(&Header::default(), &claims, &key).unwrap();

        let (status, _) = status_with_auth_header(&format!("Bearer {token}")).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    // ---------- Le rôle vient de la base, pas du token (AuthUser) ----------

    #[tokio::test]
    async fn demoted_admin_loses_access_immediately() {
        // le token dit encore admin, mais la base dit étudiant (repassé étudiant entre-temps)
        let (status, body) = send(
            test_app(users_with_role(Role::Student), MockHealthRepository::new()),
            get_as("/api/users", &admin_token()),
        )
        .await;

        assert_eq!(status, StatusCode::FORBIDDEN);
        assert_eq!(body["code"], "forbidden");
    }

    #[tokio::test]
    async fn promoted_user_gets_access_without_reconnecting() {
        let mut users = users_with_role(Role::Admin);
        users.expect_find_by_roles().returning(|_| Ok(vec![]));

        let (status, _) = send(
            test_app(users, MockHealthRepository::new()),
            get_as("/api/users", &token_for(Uuid::now_v7(), Role::Student)),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
    }

    #[tokio::test]
    async fn role_is_read_for_the_user_of_the_token() {
        let id = Uuid::now_v7();
        let mut users = MockUserRepository::new();
        users
            .expect_find_role_by_id()
            .with(eq(id))
            .times(1)
            .returning(|_| Ok(Some("admin".into())));
        users.expect_find_by_roles().returning(|_| Ok(vec![]));

        let (status, _) =
            send(test_app(users, MockHealthRepository::new()), get_as("/api/users", &token_for(id, Role::Admin))).await;

        assert_eq!(status, StatusCode::OK);
    }

    #[tokio::test]
    async fn deleted_user_gets_401() {
        let mut users = MockUserRepository::new();
        users.expect_find_role_by_id().returning(|_| Ok(None));

        let (status, body) =
            send(test_app(users, MockHealthRepository::new()), get_as("/api/users", &admin_token())).await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
        assert_eq!(body["code"], "unauthorized");
    }

    #[tokio::test]
    async fn role_lookup_errors_give_500() {
        let mut db_error = MockUserRepository::new();
        db_error.expect_find_role_by_id().returning(|_| Err(sqlx::Error::PoolTimedOut));
        let mut unknown_role = MockUserRepository::new();
        unknown_role.expect_find_role_by_id().returning(|_| Ok(Some("superuser".into())));

        for users in [db_error, unknown_role] {
            let (status, body) =
                send(test_app(users, MockHealthRepository::new()), get_as("/api/users", &admin_token())).await;

            assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
            assert_eq!(body["code"], "internal_error");
        }
    }
}
