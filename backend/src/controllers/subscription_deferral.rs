//! Demandes de report d'abonnement pour incapacité temporaire avec certificat médical.
//!
//! - `POST  /subscription-deferrals`          (client, multipart) dépose la demande + certificat (S3).
//! - `PUT   /subscription-deferrals/:id`      (client, multipart) modifie dates/commentaire/fichier tant que PENDING.
//! - `GET   /subscription-deferrals/me`       (client) ses propres demandes.
//! - `GET   /subscription-deferrals`          (admin) toutes les demandes, `?status=PENDING` optionnel.
//! - `GET   /subscription-deferrals/:id`      (admin) détail d'une demande.
//! - `GET   /subscription-deferrals/:id/file` (admin) télécharge/affiche le certificat.
//! - `PATCH /subscription-deferrals/:id`      (admin) `{ "status": "APPROVED" | "REJECTED" }`.

use axum::{
    extract::{multipart::MultipartRejection, DefaultBodyLimit, Multipart, State},
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use chrono::NaiveDate;
use serde::Deserialize;
use uuid::Uuid;

use crate::dtos::subscription_deferral_dto::ReviewDeferralRequest;
use crate::errors::AppError;
use crate::extractors::{
    auth_user::AuthUser,
    json::{AppJson, AppPath, AppQuery},
};
use crate::models::role::Role;
use crate::models::subscription::SubscriptionStatus;
use crate::models::subscription_deferral::{
    DeferralDecision, DeferralStatus, SubscriptionDeferral, STATUS_PENDING,
};
use crate::repositories::subscription_deferral_repository::{
    ApproveOutcome, CreateDeferralOutcome, NewDeferralFile, NewSubscriptionDeferral, RejectOutcome,
    UpdateDeferralOutcome, UpdateSubscriptionDeferral,
};
use crate::services::notification_service;
use crate::state::AppState;
use crate::utils::upload::{self, FileKind};

/// Taille maximale du certificat médical : 10 Mo.
const MAX_FILE_SIZE: usize = 10 * 1024 * 1024;
const MAX_COMMENT_CHARS: usize = 500;
const MAX_DEFERRAL_DAYS: i64 = 365;

pub fn router() -> Router<AppState> {
    Router::new()
        .route(
            "/subscription-deferrals",
            post(create_deferral)
                .get(list_deferrals)
                // La limite par défaut d'Axum est 2 Mo : on autorise 10 Mo + les champs texte.
                .layer(DefaultBodyLimit::max(MAX_FILE_SIZE + 64 * 1024)),
        )
        .route("/subscription-deferrals/me", get(list_my_deferrals))
        .route(
            "/subscription-deferrals/:id",
            get(get_deferral)
                .patch(review_deferral)
                .put(update_deferral)
                .layer(DefaultBodyLimit::max(MAX_FILE_SIZE + 64 * 1024)),
        )
        .route("/subscription-deferrals/:id/file", get(download_file))
}

#[derive(Deserialize)]
struct DeferralsQuery {
    status: Option<DeferralStatus>,
}

/// Le client dépose une demande de report pour un de ses abonnements actifs.
async fn create_deferral(
    State(state): State<AppState>,
    auth: AuthUser,
    multipart: Result<Multipart, MultipartRejection>,
) -> Result<(StatusCode, Json<SubscriptionDeferral>), AppError> {
    let multipart = multipart.map_err(|rejection| AppError::BadRequest(rejection.body_text()))?;
    let parsed = parse_deferral_multipart(multipart, true, true).await?;
    let subscription_id = parsed
        .subscription_id
        .ok_or_else(|| AppError::Validation("Champ subscription_id manquant".into()))?;
    let upload_file = parsed
        .file
        .ok_or_else(|| AppError::Validation("Champ file manquant".into()))?;

    let subscription = state
        .deferrals
        .find_subscription_by_id(subscription_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Abonnement introuvable".into()))?;

    if subscription.user_id != auth.id {
        return Err(AppError::Forbidden);
    }

    if subscription.status != SubscriptionStatus::Active {
        return Err(AppError::Conflict(
            "Seul un abonnement actif peut faire l'objet d'un report.".into(),
        ));
    }

    if state
        .deferrals
        .has_pending_for_subscription(subscription.id)
        .await?
    {
        return Err(AppError::Conflict(
            "Une demande de report est déjà en attente pour cet abonnement.".into(),
        ));
    }

    let id = Uuid::now_v7();
    let file_key = format!("subscription-deferrals/{id}.{}", upload_file.kind.extension());
    let size_bytes = upload_file.content.len() as i64;

    state
        .storage
        .put(&file_key, upload_file.content, upload_file.kind.content_type())
        .await?;

    let new_deferral = NewSubscriptionDeferral {
        id,
        subscription_id: subscription.id,
        user_id: auth.id,
        incapacity_start_date: parsed.incapacity_start_date,
        incapacity_end_date: parsed.incapacity_end_date,
        incapacity_days: parsed.incapacity_days,
        comment: parsed.comment,
        file_key: file_key.clone(),
        file_name: upload_file.file_name,
        content_type: upload_file.kind.content_type().to_owned(),
        size_bytes,
    };

    let outcome = state.deferrals.create(new_deferral).await;
    if !matches!(outcome, Ok(CreateDeferralOutcome::Created(_))) {
        cleanup_orphan_file(&state, &file_key).await;
    }

    match outcome? {
        CreateDeferralOutcome::Created(created) => {
            notification_service::notify_admins_deferral_submitted(&state, &created, false).await;
            Ok((StatusCode::CREATED, Json(created)))
        }
        CreateDeferralOutcome::AlreadyPending => Err(AppError::Conflict(
            "Une demande de report est déjà en attente pour cet abonnement.".into(),
        )),
    }
}

/// Le client propriétaire modifie une demande encore en attente (`PENDING`) :
/// dates d'incapacité, commentaire et/ou remplacement optionnel du justificatif.
async fn update_deferral(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>,
    multipart: Result<Multipart, MultipartRejection>,
) -> Result<Json<SubscriptionDeferral>, AppError> {
    let multipart = multipart.map_err(|rejection| AppError::BadRequest(rejection.body_text()))?;
    let parsed = parse_deferral_multipart(multipart, false, false).await?;

    let existing = find_deferral(&state, id).await?;
    if existing.user_id != auth.id {
        return Err(AppError::Forbidden);
    }
    if existing.status != STATUS_PENDING {
        return Err(AppError::Conflict(
            "Seule une demande en attente de validation peut être modifiée.".into(),
        ));
    }

    let new_file = match parsed.file {
        Some(upload_file) => {
            let new_key = format!(
                "subscription-deferrals/{id}-{}.{}",
                Uuid::now_v7(),
                upload_file.kind.extension()
            );
            let size_bytes = upload_file.content.len() as i64;
            let content_type = upload_file.kind.content_type().to_owned();
            state
                .storage
                .put(&new_key, upload_file.content, &content_type)
                .await?;
            Some(NewDeferralFile {
                file_key: new_key,
                file_name: upload_file.file_name,
                content_type,
                size_bytes,
            })
        }
        None => None,
    };
    let uploaded_key = new_file.as_ref().map(|f| f.file_key.clone());

    let outcome = state
        .deferrals
        .update_pending(UpdateSubscriptionDeferral {
            id,
            user_id: auth.id,
            incapacity_start_date: parsed.incapacity_start_date,
            incapacity_end_date: parsed.incapacity_end_date,
            incapacity_days: parsed.incapacity_days,
            comment: parsed.comment,
            new_file,
        })
        .await;

    if !matches!(outcome, Ok(UpdateDeferralOutcome::Updated(_))) {
        if let Some(ref key) = uploaded_key {
            cleanup_orphan_file(&state, key).await;
        }
    }

    match outcome? {
        UpdateDeferralOutcome::Updated(updated) => {
            if uploaded_key.is_some() {
                cleanup_orphan_file(&state, &existing.file_key).await;
            }
            notification_service::notify_admins_deferral_submitted(&state, &updated, true).await;
            Ok(Json(updated))
        }
        UpdateDeferralOutcome::NotFound => Err(AppError::NotFound("Demande de report introuvable".into())),
        UpdateDeferralOutcome::Forbidden => Err(AppError::Forbidden),
        UpdateDeferralOutcome::NotPending => Err(AppError::Conflict(
            "Seule une demande en attente de validation peut être modifiée.".into(),
        )),
    }
}

async fn cleanup_orphan_file(state: &AppState, file_key: &str) {
    if let Err(err) = state.storage.delete(file_key).await {
        tracing::warn!("fichier S3 {file_key} non supprimé : {err:#}");
    }
}

/// Demandes de report du client connecté, les plus récentes d'abord.
async fn list_my_deferrals(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<Vec<SubscriptionDeferral>>, AppError> {
    let items = state.deferrals.find_by_user(auth.id).await?;
    Ok(Json(items))
}

/// Toutes les demandes de report (admin), les plus récentes d'abord.
async fn list_deferrals(
    State(state): State<AppState>,
    auth: AuthUser,
    AppQuery(query): AppQuery<DeferralsQuery>,
) -> Result<Json<Vec<SubscriptionDeferral>>, AppError> {
    auth.require_min_role(Role::Admin)?;
    let status = query.status.map(|s| s.as_str().to_owned());
    let items = state.deferrals.find_all(status).await?;
    Ok(Json(items))
}

/// Détail d'une demande de report (admin).
async fn get_deferral(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>,
) -> Result<Json<SubscriptionDeferral>, AppError> {
    auth.require_min_role(Role::Admin)?;
    Ok(Json(find_deferral(&state, id).await?))
}

/// Fichier justificatif d'une demande (admin), affiché directement par le navigateur.
async fn download_file(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>,
) -> Result<Response, AppError> {
    auth.require_min_role(Role::Admin)?;

    let deferral = find_deferral(&state, id).await?;
    let content = state.storage.get(&deferral.file_key).await?;
    let disposition = format!(
        "inline; filename=\"{}\"",
        upload::header_safe_file_name(&deferral.file_name)
    );

    Ok((
        [
            (header::CONTENT_TYPE, deferral.content_type),
            (header::CONTENT_DISPOSITION, disposition),
            (header::X_CONTENT_TYPE_OPTIONS, "nosniff".to_owned()),
        ],
        content,
    )
        .into_response())
}

/// L'admin approuve ou refuse une demande de report.
/// - APPROVED : prolonge `end_date` de l'abonnement actif de `incapacity_days`, puis notifie le client.
/// - REJECTED : marque refusée sans modifier l'abonnement, puis notifie le client.
async fn review_deferral(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>,
    AppJson(payload): AppJson<ReviewDeferralRequest>,
) -> Result<Json<SubscriptionDeferral>, AppError> {
    auth.require_min_role(Role::Admin)?;

    let not_pending = || AppError::BadRequest("Cette demande de report a déjà été traitée".into());
    let not_found = || AppError::NotFound("Demande de report introuvable".into());

    let reviewed = match payload.status {
        DeferralDecision::Approved => match state.deferrals.approve(id, auth.id).await? {
            ApproveOutcome::Approved(deferral) => deferral,
            ApproveOutcome::NotFound => return Err(not_found()),
            ApproveOutcome::NotPending => return Err(not_pending()),
            ApproveOutcome::SubscriptionNotActive => {
                return Err(AppError::Conflict(
                    "L'abonnement n'est plus actif et ne peut plus être prolongé.".into(),
                ))
            }
        },
        DeferralDecision::Rejected => match state.deferrals.reject(id, auth.id).await? {
            RejectOutcome::Rejected(deferral) => deferral,
            RejectOutcome::NotFound => return Err(not_found()),
            RejectOutcome::NotPending => return Err(not_pending()),
        },
    };

    notification_service::notify_subscription_deferral_reviewed(&state, &reviewed).await;

    Ok(Json(reviewed))
}

async fn find_deferral(state: &AppState, id: Uuid) -> Result<SubscriptionDeferral, AppError> {
    state
        .deferrals
        .find_by_id(id)
        .await?
        .ok_or_else(|| AppError::NotFound("Demande de report introuvable".into()))
}

struct UploadedFile {
    file_name: String,
    kind: FileKind,
    content: Vec<u8>,
}

struct ParsedDeferralForm {
    subscription_id: Option<Uuid>,
    incapacity_start_date: NaiveDate,
    incapacity_end_date: NaiveDate,
    incapacity_days: i32,
    comment: Option<String>,
    file: Option<UploadedFile>,
}

fn multipart_err(err: axum::extract::multipart::MultipartError) -> AppError {
    upload::multipart_error(err, "Le fichier dépasse la taille maximale de 10 Mo.")
}

async fn parse_deferral_multipart(
    mut multipart: Multipart,
    require_subscription_id: bool,
    require_file: bool,
) -> Result<ParsedDeferralForm, AppError> {
    let mut subscription_id: Option<Uuid> = None;
    let mut start_date: Option<NaiveDate> = None;
    let mut end_date: Option<NaiveDate> = None;
    let mut comment: Option<String> = None;
    let mut file: Option<(String, Vec<u8>)> = None;

    while let Some(field) = multipart.next_field().await.map_err(multipart_err)? {
        match field.name() {
            Some("subscription_id") => {
                let text = field.text().await.map_err(multipart_err)?;
                let id = text
                    .trim()
                    .parse::<Uuid>()
                    .map_err(|_| AppError::Validation("subscription_id doit être un UUID".into()))?;
                subscription_id = Some(id);
            }
            Some("incapacity_start_date") => {
                let text = field.text().await.map_err(multipart_err)?;
                let parsed = NaiveDate::parse_from_str(text.trim(), "%Y-%m-%d").map_err(|_| {
                    AppError::Validation("incapacity_start_date doit être au format AAAA-MM-JJ".into())
                })?;
                start_date = Some(parsed);
            }
            Some("incapacity_end_date") => {
                let text = field.text().await.map_err(multipart_err)?;
                let parsed = NaiveDate::parse_from_str(text.trim(), "%Y-%m-%d").map_err(|_| {
                    AppError::Validation("incapacity_end_date doit être au format AAAA-MM-JJ".into())
                })?;
                end_date = Some(parsed);
            }
            Some("comment") => {
                let text = field.text().await.map_err(multipart_err)?;
                let trimmed = text.trim();
                if !trimmed.is_empty() {
                    if trimmed.chars().count() > MAX_COMMENT_CHARS {
                        return Err(AppError::Validation(format!(
                            "Le commentaire ne peut pas dépasser {MAX_COMMENT_CHARS} caractères."
                        )));
                    }
                    comment = Some(trimmed.to_owned());
                }
            }
            Some("file") => {
                let file_name = field.file_name().unwrap_or_default().to_owned();
                let bytes = field.bytes().await.map_err(multipart_err)?;
                file = Some((file_name, bytes.to_vec()));
            }
            _ => {}
        }
    }

    if require_subscription_id && subscription_id.is_none() {
        return Err(AppError::Validation("Champ subscription_id manquant".into()));
    }
    let incapacity_start_date = start_date
        .ok_or_else(|| AppError::Validation("Champ incapacity_start_date manquant".into()))?;
    let incapacity_end_date = end_date
        .ok_or_else(|| AppError::Validation("Champ incapacity_end_date manquant".into()))?;

    if incapacity_end_date < incapacity_start_date {
        return Err(AppError::Validation(
            "La date de fin doit être postérieure ou égale à la date de début.".into(),
        ));
    }

    let days = (incapacity_end_date - incapacity_start_date).num_days() + 1;
    if !(1..=MAX_DEFERRAL_DAYS).contains(&days) {
        return Err(AppError::Validation(format!(
            "La durée d'incapacité doit être comprise entre 1 et {MAX_DEFERRAL_DAYS} jours."
        )));
    }

    let uploaded_file = match file {
        Some((file_name, content)) => {
            if content.is_empty() {
                return Err(AppError::Validation("Le fichier sélectionné est vide.".into()));
            }
            if content.len() > MAX_FILE_SIZE {
                return Err(AppError::Validation(
                    "Le fichier dépasse la taille maximale de 10 Mo.".into(),
                ));
            }
            let kind = FileKind::detect(&content).ok_or_else(|| {
                AppError::Validation("Formats acceptés : JPG, JPEG, PNG, WEBP ou PDF.".into())
            })?;
            Some(UploadedFile {
                file_name: upload::clean_file_name(&file_name, kind.extension()),
                kind,
                content,
            })
        }
        None if require_file => return Err(AppError::Validation("Champ file manquant".into())),
        None => None,
    };

    Ok(ParsedDeferralForm {
        subscription_id,
        incapacity_start_date,
        incapacity_end_date,
        incapacity_days: days as i32,
        comment,
        file: uploaded_file,
    })
}

#[cfg(test)]
mod tests {
    use axum::{
        body::Body,
        http::{header, Method, Request, StatusCode},
    };
    use chrono::{NaiveDate, Utc};
    use http_body_util::BodyExt;
    use mockall::predicate::eq;
    use serde_json::json;
    use tower::ServiceExt;
    use uuid::Uuid;

    use crate::dtos::user_response::UserResponse;
    use crate::models::role::Role;
    use crate::models::subscription::{Subscription, SubscriptionStatus};
    use crate::models::subscription_deferral::SubscriptionDeferral;
    use crate::repositories::health_repository::MockHealthRepository;
    use crate::repositories::notification_repository::MockNotificationRepository;
    use crate::repositories::subscription_deferral_repository::{
        ApproveOutcome, CreateDeferralOutcome, MockSubscriptionDeferralRepository, RejectOutcome,
        UpdateDeferralOutcome,
    };
    use crate::repositories::user_repository::MockUserRepository;
    use crate::services::email_service::MockEmailService;
    use crate::services::storage_service::MockFileStorage;
    use crate::test_utils::{
        get, get_as, patch_json_as, post_json_as, send, test_app, test_app_with_deferrals,
        token_for, users_with_role,
    };
    use crate::utils::upload::FileKind;

    const BOUNDARY: &str = "kinelinedeferralboundary";

    fn build_multipart_request(
        method: Method,
        uri: &str,
        token: &str,
        subscription_id: Option<&str>,
        start_date: &str,
        end_date: &str,
        comment: Option<&str>,
        file: Option<(&str, &str, &[u8])>,
    ) -> Request<Body> {
        let mut body: Vec<u8> = Vec::new();
        if let Some(sub_id) = subscription_id {
            body.extend_from_slice(
                format!(
                    "--{BOUNDARY}\r\nContent-Disposition: form-data; name=\"subscription_id\"\r\n\r\n{sub_id}\r\n"
                )
                .as_bytes(),
            );
        }
        for (name, val) in [
            ("incapacity_start_date", start_date),
            ("incapacity_end_date", end_date),
        ] {
            body.extend_from_slice(
                format!(
                    "--{BOUNDARY}\r\nContent-Disposition: form-data; name=\"{name}\"\r\n\r\n{val}\r\n"
                )
                .as_bytes(),
            );
        }
        if let Some(c) = comment {
            body.extend_from_slice(
                format!(
                    "--{BOUNDARY}\r\nContent-Disposition: form-data; name=\"comment\"\r\n\r\n{c}\r\n"
                )
                .as_bytes(),
            );
        }
        if let Some((filename, content_type, content)) = file {
            body.extend_from_slice(
                format!(
                    "--{BOUNDARY}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\nContent-Type: {content_type}\r\n\r\n"
                )
                .as_bytes(),
            );
            body.extend_from_slice(content);
            body.extend_from_slice(b"\r\n");
        }
        body.extend_from_slice(format!("--{BOUNDARY}--\r\n").as_bytes());

        Request::builder()
            .method(method)
            .uri(uri)
            .header("authorization", format!("Bearer {token}"))
            .header("content-type", format!("multipart/form-data; boundary={BOUNDARY}"))
            .body(Body::from(body))
            .unwrap()
    }

    fn build_multipart(
        token: &str,
        subscription_id: &str,
        start_date: &str,
        end_date: &str,
        comment: Option<&str>,
        file: Option<(&str, &str, &[u8])>,
    ) -> Request<Body> {
        build_multipart_request(
            Method::POST,
            "/api/subscription-deferrals",
            token,
            Some(subscription_id),
            start_date,
            end_date,
            comment,
            file,
        )
    }

    fn client_app() -> axum::Router {
        test_app(users_with_role(Role::Client), MockHealthRepository::new())
    }

    fn client_expecting_admin_bell(
        expected_title: &'static str,
    ) -> (MockUserRepository, MockNotificationRepository) {
        let mut users = users_with_role(Role::Client);
        let admin_id = Uuid::now_v7();
        users
            .expect_find_by_roles()
            .with(eq(vec![Role::Admin]))
            .returning(move |_| {
                Ok(vec![UserResponse {
                    id: admin_id,
                    first_name: "Admin".into(),
                    last_name: "Kineline".into(),
                    email: "admin@kineline.be".into(),
                    birth_date: NaiveDate::from_ymd_opt(1990, 1, 1).unwrap(),
                    role: "admin".into(),
                }])
            });
        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_create_for_users()
            .withf(move |ids, title, _| ids == [admin_id] && title == expected_title)
            .returning(|_, _, _| Ok(vec![]));
        (users, notifications)
    }

    fn sample_subscription(user_id: Uuid, status: SubscriptionStatus) -> Subscription {
        Subscription {
            id: Uuid::now_v7(),
            user_id,
            formula_id: Uuid::now_v7(),
            activity_id: Uuid::now_v7(),
            price_paid_cents: 10500,
            remaining_sessions: 7,
            start_date: Some(NaiveDate::from_ymd_opt(2026, 11, 1).unwrap()),
            end_date: Some(NaiveDate::from_ymd_opt(2027, 1, 24).unwrap()),
            status,
            created_at: Utc::now(),
        }
    }

    fn sample_deferral(id: Uuid, user_id: Uuid, status: &str) -> SubscriptionDeferral {
        SubscriptionDeferral {
            id,
            subscription_id: Uuid::now_v7(),
            user_id,
            incapacity_start_date: NaiveDate::from_ymd_opt(2026, 12, 10).unwrap(),
            incapacity_end_date: NaiveDate::from_ymd_opt(2026, 12, 19).unwrap(),
            incapacity_days: 10,
            comment: Some("Entorse".into()),
            file_name: "certificat.webp".into(),
            content_type: "image/webp".into(),
            size_bytes: 16,
            status: status.into(),
            reviewed_by: None,
            reviewed_at: None,
            created_at: Utc::now(),
            first_name: "Jane".into(),
            last_name: "Doe".into(),
            email: "jane@kineline.be".into(),
            activity_name: "Aquagym".into(),
            formula_description: "10 séances (15 semaines)".into(),
            subscription_start_date: Some(NaiveDate::from_ymd_opt(2026, 11, 1).unwrap()),
            subscription_end_date: Some(NaiveDate::from_ymd_opt(2027, 2, 3).unwrap()),
            subscription_status: SubscriptionStatus::Active,
            file_key: format!("subscription-deferrals/{id}.webp"),
        }
    }

    #[test]
    fn detects_pdf_jpeg_png_and_webp() {
        assert_eq!(FileKind::detect(b"%PDF-1.7 ..."), Some(FileKind::Pdf));
        assert_eq!(FileKind::detect(&[0xFF, 0xD8, 0xFF, 0xE0]), Some(FileKind::Jpeg));
        assert_eq!(FileKind::detect(b"\x89PNG\r\n\x1a\n..."), Some(FileKind::Png));
        assert_eq!(FileKind::detect(b"RIFF\x00\x00\x00\x00WEBPVP8 "), Some(FileKind::Webp));
        assert_eq!(FileKind::detect(b"<html></html>"), None);
    }

    #[tokio::test]
    async fn upload_returns_401_without_token() {
        let mut req = build_multipart(
            "x",
            &Uuid::now_v7().to_string(),
            "2026-12-10",
            "2026-12-19",
            None,
            Some(("c.pdf", "application/pdf", b"%PDF-1.4")),
        );
        req.headers_mut().remove("authorization");

        let (status, _) = send(
            test_app(MockUserRepository::new(), MockHealthRepository::new()),
            req,
        )
        .await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn upload_validation_errors_return_422_and_400() {
        let token = token_for(Uuid::now_v7(), Role::Client);
        let sub_id = Uuid::now_v7().to_string();

        // Missing file
        let (status, body) = send(
            client_app(),
            build_multipart(&token, &sub_id, "2026-12-10", "2026-12-19", None, None),
        )
        .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body["message"], "Champ file manquant");

        // End date before start date
        let (status, _) = send(
            client_app(),
            build_multipart(
                &token,
                &sub_id,
                "2026-12-20",
                "2026-12-10",
                None,
                Some(("c.pdf", "application/pdf", b"%PDF-1.4")),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);

        // Exceeds 365 days
        let (status, _) = send(
            client_app(),
            build_multipart(
                &token,
                &sub_id,
                "2026-01-01",
                "2027-01-05",
                None,
                Some(("c.pdf", "application/pdf", b"%PDF-1.4")),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);

        // Unsupported file bytes
        let (status, _) = send(
            client_app(),
            build_multipart(
                &token,
                &sub_id,
                "2026-12-10",
                "2026-12-19",
                None,
                Some(("bad.exe", "application/octet-stream", b"MZ\x90\x00")),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);

        // Comment > 500 chars
        let long_comment = "a".repeat(501);
        let (status, _) = send(
            client_app(),
            build_multipart(
                &token,
                &sub_id,
                "2026-12-10",
                "2026-12-19",
                Some(&long_comment),
                Some(("c.pdf", "application/pdf", b"%PDF-1.4")),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);

        // Non-multipart -> 400
        let (status, _) = send(
            client_app(),
            post_json_as("/api/subscription-deferrals", json!({}), &token),
        )
        .await;
        assert_eq!(status, StatusCode::BAD_REQUEST);
    }

    #[tokio::test]
    async fn upload_checks_ownership_active_status_and_pending_uniqueness() {
        let user_id = Uuid::now_v7();
        let other_id = Uuid::now_v7();
        let token = token_for(user_id, Role::Client);

        // Other user's subscription -> 403
        let mut deferrals = MockSubscriptionDeferralRepository::new();
        deferrals
            .expect_find_subscription_by_id()
            .returning(move |_| Ok(Some(sample_subscription(other_id, SubscriptionStatus::Active))));

        let app = test_app_with_deferrals(
            users_with_role(Role::Client),
            deferrals,
            MockFileStorage::new(),
            MockNotificationRepository::new(),
            MockEmailService::new(),
        );
        let (status, _) = send(
            app,
            build_multipart(
                &token,
                &Uuid::now_v7().to_string(),
                "2026-12-10",
                "2026-12-19",
                None,
                Some(("c.webp", "image/webp", b"RIFF1234WEBP")),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::FORBIDDEN);

        // Pending activation subscription -> 409
        let mut deferrals = MockSubscriptionDeferralRepository::new();
        deferrals.expect_find_subscription_by_id().returning(move |_| {
            Ok(Some(sample_subscription(
                user_id,
                SubscriptionStatus::PendingActivation,
            )))
        });

        let app = test_app_with_deferrals(
            users_with_role(Role::Client),
            deferrals,
            MockFileStorage::new(),
            MockNotificationRepository::new(),
            MockEmailService::new(),
        );
        let (status, _) = send(
            app,
            build_multipart(
                &token,
                &Uuid::now_v7().to_string(),
                "2026-12-10",
                "2026-12-19",
                None,
                Some(("c.webp", "image/webp", b"RIFF1234WEBP")),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::CONFLICT);
    }

    #[tokio::test]
    async fn upload_valid_webp_stores_in_s3_and_returns_201() {
        let user_id = Uuid::now_v7();
        let token = token_for(user_id, Role::Client);
        let sub = sample_subscription(user_id, SubscriptionStatus::Active);
        let sub_id = sub.id;

        let mut deferrals = MockSubscriptionDeferralRepository::new();
        deferrals.expect_find_subscription_by_id().returning(move |_| {
            Ok(Some(Subscription {
                id: sub_id,
                user_id,
                formula_id: sub.formula_id,
                activity_id: sub.activity_id,
                price_paid_cents: sub.price_paid_cents,
                remaining_sessions: sub.remaining_sessions,
                start_date: sub.start_date,
                end_date: sub.end_date,
                status: SubscriptionStatus::Active,
                created_at: sub.created_at,
            }))
        });
        deferrals
            .expect_has_pending_for_subscription()
            .with(eq(sub_id))
            .returning(|_| Ok(false));
        deferrals.expect_create().returning(|new_def| {
            let mut created = sample_deferral(new_def.id, new_def.user_id, "PENDING");
            created.subscription_id = new_def.subscription_id;
            created.incapacity_days = new_def.incapacity_days;
            created.file_name = new_def.file_name;
            Ok(CreateDeferralOutcome::Created(created))
        });

        let mut storage = MockFileStorage::new();
        storage
            .expect_put()
            .withf(|key, _, content_type| {
                key.starts_with("subscription-deferrals/")
                    && key.ends_with(".webp")
                    && content_type == "image/webp"
            })
            .returning(|_, _, _| Ok(()));

        let (users, notifications) = client_expecting_admin_bell("Nouvelle demande de report");

        let app = test_app_with_deferrals(
            users,
            deferrals,
            storage,
            notifications,
            MockEmailService::new(),
        );
        let (status, body) = send(
            app,
            build_multipart(
                &token,
                &sub_id.to_string(),
                "2026-12-10",
                "2026-12-19",
                Some("Entorse"),
                Some(("certificat.webp", "image/webp", b"RIFF1234WEBP")),
            ),
        )
        .await;

        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(body["status"], "PENDING");
        assert_eq!(body["incapacity_days"], 10);
        assert_eq!(body["file_name"], "certificat.webp");
        assert!(body.get("file_key").is_none());
    }

    #[tokio::test]
    async fn admin_routes_return_403_for_client_and_student() {
        for role in [Role::Client, Role::Student] {
            let token = token_for(Uuid::now_v7(), role);
            let id = Uuid::now_v7();

            for uri in [
                "/api/subscription-deferrals".to_owned(),
                format!("/api/subscription-deferrals/{id}"),
                format!("/api/subscription-deferrals/{id}/file"),
            ] {
                let (status, _) = send(
                    test_app(users_with_role(role), MockHealthRepository::new()),
                    get_as(&uri, &token),
                )
                .await;
                assert_eq!(status, StatusCode::FORBIDDEN, "GET {uri}");
            }

            let (status, _) = send(
                test_app(users_with_role(role), MockHealthRepository::new()),
                patch_json_as(
                    &format!("/api/subscription-deferrals/{id}"),
                    json!({ "status": "APPROVED" }),
                    &token,
                ),
            )
            .await;
            assert_eq!(status, StatusCode::FORBIDDEN);
        }

        let (status, _) = send(
            test_app(MockUserRepository::new(), MockHealthRepository::new()),
            get("/api/subscription-deferrals"),
        )
        .await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn get_my_deferrals_and_download_file_work() {
        let client_id = Uuid::now_v7();
        let deferral_id = Uuid::now_v7();
        let client_token = token_for(client_id, Role::Client);
        let admin_token = token_for(Uuid::now_v7(), Role::Admin);

        let mut deferrals = MockSubscriptionDeferralRepository::new();
        deferrals
            .expect_find_by_user()
            .with(eq(client_id))
            .returning(move |_| Ok(vec![sample_deferral(deferral_id, client_id, "PENDING")]));

        let app = test_app_with_deferrals(
            users_with_role(Role::Client),
            deferrals,
            MockFileStorage::new(),
            MockNotificationRepository::new(),
            MockEmailService::new(),
        );
        let (status, body) = send(app, get_as("/api/subscription-deferrals/me", &client_token)).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(body.as_array().unwrap().len(), 1);

        let mut deferrals = MockSubscriptionDeferralRepository::new();
        deferrals
            .expect_find_by_id()
            .with(eq(deferral_id))
            .returning(move |_| Ok(Some(sample_deferral(deferral_id, client_id, "PENDING"))));
        let mut storage = MockFileStorage::new();
        storage
            .expect_get()
            .with(eq(format!("subscription-deferrals/{deferral_id}.webp")))
            .returning(|_| Ok(b"RIFF1234WEBP".to_vec()));
        let app = test_app_with_deferrals(
            users_with_role(Role::Admin),
            deferrals,
            storage,
            MockNotificationRepository::new(),
            MockEmailService::new(),
        );
        let response = app
            .oneshot(get_as(
                &format!("/api/subscription-deferrals/{deferral_id}/file"),
                &admin_token,
            ))
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(
            response.headers().get(header::CONTENT_TYPE).unwrap(),
            "image/webp"
        );
        assert_eq!(
            response.headers().get(header::X_CONTENT_TYPE_OPTIONS).unwrap(),
            "nosniff"
        );
        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        assert_eq!(bytes.as_ref(), b"RIFF1234WEBP");
    }

    #[tokio::test]
    async fn admin_approve_extends_and_sends_notification_and_email() {
        let client_id = Uuid::now_v7();
        let admin_id = Uuid::now_v7();
        let deferral_id = Uuid::now_v7();
        let admin_token = token_for(admin_id, Role::Admin);

        let mut users = users_with_role(Role::Admin);
        users
            .expect_find_by_id()
            .with(eq(client_id))
            .returning(move |id| {
                Ok(Some(UserResponse {
                    id,
                    first_name: "Jane".into(),
                    last_name: "Doe".into(),
                    email: "jane@kineline.be".into(),
                    birth_date: NaiveDate::from_ymd_opt(1995, 5, 12).unwrap(),
                    role: "client".into(),
                }))
            });

        let mut deferrals = MockSubscriptionDeferralRepository::new();
        deferrals
            .expect_approve()
            .with(eq(deferral_id), eq(admin_id))
            .returning(move |id, _| Ok(ApproveOutcome::Approved(sample_deferral(id, client_id, "APPROVED"))));

        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_create_for_users()
            .withf(move |ids, title, _| ids == [client_id] && title == "Demande de report approuvée")
            .returning(|_, _, _| Ok(vec![]));

        let mut email = MockEmailService::new();
        email
            .expect_send_email()
            .withf(|to, _, subject, _, _| to == "jane@kineline.be" && subject.contains("approuvé"))
            .returning(|_, _, _, _, _| Ok(()));

        let app = test_app_with_deferrals(
            users,
            deferrals,
            MockFileStorage::new(),
            notifications,
            email,
        );
        let (status, body) = send(
            app,
            patch_json_as(
                &format!("/api/subscription-deferrals/{deferral_id}"),
                json!({ "status": "APPROVED" }),
                &admin_token,
            ),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["status"], "APPROVED");
    }

    #[tokio::test]
    async fn admin_reject_notifies_and_returns_conflict_or_bad_request_when_invalid() {
        let client_id = Uuid::now_v7();
        let admin_id = Uuid::now_v7();
        let deferral_id = Uuid::now_v7();
        let admin_token = token_for(admin_id, Role::Admin);

        let mut users = users_with_role(Role::Admin);
        users.expect_find_by_id().returning(|_| Ok(None));
        let mut deferrals = MockSubscriptionDeferralRepository::new();
        deferrals
            .expect_reject()
            .with(eq(deferral_id), eq(admin_id))
            .returning(move |id, _| Ok(RejectOutcome::Rejected(sample_deferral(id, client_id, "REJECTED"))));
        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_create_for_users()
            .withf(|_, title, _| title == "Demande de report refusée")
            .returning(|_, _, _| Ok(vec![]));

        let app = test_app_with_deferrals(
            users,
            deferrals,
            MockFileStorage::new(),
            notifications,
            MockEmailService::new(),
        );
        let (status, body) = send(
            app,
            patch_json_as(
                &format!("/api/subscription-deferrals/{deferral_id}"),
                json!({ "status": "REJECTED" }),
                &admin_token,
            ),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["status"], "REJECTED");

        // Subscription no longer active on approve -> 409
        let mut deferrals = MockSubscriptionDeferralRepository::new();
        deferrals
            .expect_approve()
            .returning(|_, _| Ok(ApproveOutcome::SubscriptionNotActive));
        let app = test_app_with_deferrals(
            users_with_role(Role::Admin),
            deferrals,
            MockFileStorage::new(),
            MockNotificationRepository::new(),
            MockEmailService::new(),
        );
        let (status, _) = send(
            app,
            patch_json_as(
                &format!("/api/subscription-deferrals/{deferral_id}"),
                json!({ "status": "APPROVED" }),
                &admin_token,
            ),
        )
        .await;
        assert_eq!(status, StatusCode::CONFLICT);
    }

    #[tokio::test]
    async fn client_can_update_pending_dates_without_replacing_file() {
        let client_id = Uuid::now_v7();
        let deferral_id = Uuid::now_v7();
        let token = token_for(client_id, Role::Client);

        let mut deferrals = MockSubscriptionDeferralRepository::new();
        deferrals
            .expect_find_by_id()
            .with(eq(deferral_id))
            .returning(move |id| Ok(Some(sample_deferral(id, client_id, "PENDING"))));
        deferrals
            .expect_update_pending()
            .withf(move |u| {
                u.id == deferral_id
                    && u.user_id == client_id
                    && u.incapacity_days == 15
                    && u.new_file.is_none()
                    && u.comment.as_deref() == Some("Prolongation médecin")
            })
            .returning(move |u| {
                let mut updated = sample_deferral(u.id, u.user_id, "PENDING");
                updated.incapacity_start_date = u.incapacity_start_date;
                updated.incapacity_end_date = u.incapacity_end_date;
                updated.incapacity_days = u.incapacity_days;
                updated.comment = u.comment;
                Ok(UpdateDeferralOutcome::Updated(updated))
            });

        let (users, notifications) = client_expecting_admin_bell("Demande de report modifiée");

        let app = test_app_with_deferrals(
            users,
            deferrals,
            MockFileStorage::new(),
            notifications,
            MockEmailService::new(),
        );

        let (status, body) = send(
            app,
            build_multipart_request(
                Method::PUT,
                &format!("/api/subscription-deferrals/{deferral_id}"),
                &token,
                None,
                "2026-12-10",
                "2026-12-24",
                Some("Prolongation médecin"),
                None,
            ),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["incapacity_days"], 15);
        assert_eq!(body["file_name"], "certificat.webp");
        assert_eq!(body["comment"], "Prolongation médecin");
    }

    #[tokio::test]
    async fn client_can_replace_file_on_pending_deferral_and_deletes_old_file() {
        let client_id = Uuid::now_v7();
        let deferral_id = Uuid::now_v7();
        let token = token_for(client_id, Role::Client);
        let old_key = format!("subscription-deferrals/{deferral_id}.webp");

        let mut deferrals = MockSubscriptionDeferralRepository::new();
        deferrals
            .expect_find_by_id()
            .with(eq(deferral_id))
            .returning(move |id| Ok(Some(sample_deferral(id, client_id, "PENDING"))));
        deferrals
            .expect_update_pending()
            .withf(|u| u.new_file.as_ref().is_some_and(|f| f.file_name == "nouveau.pdf"))
            .returning(move |u| {
                let mut updated = sample_deferral(u.id, u.user_id, "PENDING");
                let f = u.new_file.unwrap();
                updated.file_key = f.file_key;
                updated.file_name = f.file_name;
                updated.content_type = f.content_type;
                updated.size_bytes = f.size_bytes;
                Ok(UpdateDeferralOutcome::Updated(updated))
            });

        let mut storage = MockFileStorage::new();
        storage
            .expect_put()
            .withf(move |key, _, ct| {
                key.starts_with(&format!("subscription-deferrals/{deferral_id}-"))
                    && key.ends_with(".pdf")
                    && ct == "application/pdf"
            })
            .returning(|_, _, _| Ok(()));
        storage
            .expect_delete()
            .with(eq(old_key))
            .returning(|_| Ok(()));

        let (users, notifications) = client_expecting_admin_bell("Demande de report modifiée");

        let app = test_app_with_deferrals(
            users,
            deferrals,
            storage,
            notifications,
            MockEmailService::new(),
        );

        let (status, body) = send(
            app,
            build_multipart_request(
                Method::PUT,
                &format!("/api/subscription-deferrals/{deferral_id}"),
                &token,
                None,
                "2026-12-10",
                "2026-12-19",
                None,
                Some(("nouveau.pdf", "application/pdf", b"%PDF-1.7")),
            ),
        )
        .await;

        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["file_name"], "nouveau.pdf");
    }

    #[tokio::test]
    async fn update_rejects_other_users_and_non_pending_and_cleans_up_orphan_on_race() {
        let owner_id = Uuid::now_v7();
        let other_id = Uuid::now_v7();
        let deferral_id = Uuid::now_v7();

        // Other user -> 403
        let mut deferrals = MockSubscriptionDeferralRepository::new();
        deferrals
            .expect_find_by_id()
            .returning(move |id| Ok(Some(sample_deferral(id, owner_id, "PENDING"))));

        let app = test_app_with_deferrals(
            users_with_role(Role::Client),
            deferrals,
            MockFileStorage::new(),
            MockNotificationRepository::new(),
            MockEmailService::new(),
        );
        let (status, _) = send(
            app,
            build_multipart_request(
                Method::PUT,
                &format!("/api/subscription-deferrals/{deferral_id}"),
                &token_for(other_id, Role::Client),
                None,
                "2026-12-10",
                "2026-12-19",
                None,
                None,
            ),
        )
        .await;
        assert_eq!(status, StatusCode::FORBIDDEN);

        // Already APPROVED or REJECTED -> 409
        for non_pending in ["APPROVED", "REJECTED"] {
            let mut deferrals = MockSubscriptionDeferralRepository::new();
            deferrals
                .expect_find_by_id()
                .returning(move |id| Ok(Some(sample_deferral(id, owner_id, non_pending))));
            let app = test_app_with_deferrals(
                users_with_role(Role::Client),
                deferrals,
                MockFileStorage::new(),
                MockNotificationRepository::new(),
                MockEmailService::new(),
            );
            let (status, _) = send(
                app,
                build_multipart_request(
                    Method::PUT,
                    &format!("/api/subscription-deferrals/{deferral_id}"),
                    &token_for(owner_id, Role::Client),
                    None,
                    "2026-12-10",
                    "2026-12-19",
                    None,
                    None,
                ),
            )
            .await;
            assert_eq!(status, StatusCode::CONFLICT, "status={non_pending}");
        }

        // Race: became non-pending between read and update -> deletes new file & returns 409
        let mut deferrals = MockSubscriptionDeferralRepository::new();
        deferrals
            .expect_find_by_id()
            .returning(move |id| Ok(Some(sample_deferral(id, owner_id, "PENDING"))));
        deferrals
            .expect_update_pending()
            .returning(|_| Ok(UpdateDeferralOutcome::NotPending));

        let mut storage = MockFileStorage::new();
        storage.expect_put().returning(|_, _, _| Ok(()));
        storage
            .expect_delete()
            .withf(move |key| key.starts_with(&format!("subscription-deferrals/{deferral_id}-")))
            .returning(|_| Ok(()));

        let app = test_app_with_deferrals(
            users_with_role(Role::Client),
            deferrals,
            storage,
            MockNotificationRepository::new(),
            MockEmailService::new(),
        );
        let (status, _) = send(
            app,
            build_multipart_request(
                Method::PUT,
                &format!("/api/subscription-deferrals/{deferral_id}"),
                &token_for(owner_id, Role::Client),
                None,
                "2026-12-10",
                "2026-12-19",
                None,
                Some(("nouveau.pdf", "application/pdf", b"%PDF-1.7")),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::CONFLICT);
    }
}
