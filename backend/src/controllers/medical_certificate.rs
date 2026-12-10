//! Certificats médicaux : le client justifie qu'il ne peut pas venir à une séance réservée.
//!
//! - `POST  /certificates`          (client, multipart) dépose le fichier : la réservation est
//!                                  annulée tout de suite (même hors délai) et le crédit est rendu.
//! - `GET   /certificates`          (admin) tous les certificats, `?status=PENDING` pour filtrer.
//! - `GET   /certificates/:id`      (admin) un certificat (infos, sans le fichier).
//! - `GET   /certificates/:id/file` (admin) le fichier lui-même (PDF / image).
//! - `PATCH /certificates/:id`      (admin) `{ "status": "ACCEPTED" | "REJECTED" }` ;
//!                                  REJECTED défait l'annulation et reprend le crédit.
//!
//! Le fichier est stocké dans MinIO (S3) ; la base ne garde que sa clé.

use axum::{
    extract::{multipart::MultipartRejection, DefaultBodyLimit, Multipart, State},
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    routing::get,
    Json, Router,
};
use serde::Deserialize;
use uuid::Uuid;

use crate::dtos::review_certificate_request::ReviewCertificateRequest;
use crate::errors::AppError;
use crate::extractors::{auth_user::AuthUser, json::{AppJson, AppPath, AppQuery}};
use crate::models::medical_certificate::{CertificateStatus, MedicalCertificate, ReviewDecision};
use crate::models::reservation::STATUS_CONFIRMED;
use crate::models::role::Role;
use crate::repositories::medical_certificate_repository::{
    self as repository, CreateOutcome, NewCertificate, RejectOutcome,
};
use crate::repositories::{reservation_repository, subscription_repository};
use crate::state::AppState;

/// Taille maximale d'un certificat : 5 Mo.
const MAX_FILE_SIZE: usize = 5 * 1024 * 1024;

pub fn router() -> Router<AppState> {
    Router::new()
        .route(
            "/certificates",
            get(get_certificates)
                .post(upload_certificate)
                // la limite par défaut d'Axum est 2 Mo : on laisse passer le fichier + les autres champs
                .layer(DefaultBodyLimit::max(MAX_FILE_SIZE + 64 * 1024)),
        )
        .route("/certificates/:id", get(get_certificate).patch(review_certificate))
        .route("/certificates/:id/file", get(download_certificate))
}

/// Paramètres de `GET /certificates`.
#[derive(Deserialize)]
struct CertificatesQuery {
    status: Option<CertificateStatus>,
}

/// Le client dépose un certificat pour une de ses réservations.
/// Body `multipart/form-data` : `reservation_id` (texte) + `file` (PDF, JPEG ou PNG, 5 Mo max).
async fn upload_certificate(
    State(state): State<AppState>,
    auth: AuthUser,
    multipart: Result<Multipart, MultipartRejection>, // en DERNIER : lit le body
) -> Result<(StatusCode, Json<MedicalCertificate>), AppError> {
    let multipart = multipart.map_err(|rejection| AppError::BadRequest(rejection.body_text()))?;
    let upload = read_upload(multipart).await?;

    let reservation = reservation_repository::find_by_id(&state.db, upload.reservation_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Réservation introuvable".into()))?;

    // on ne justifie que ses propres absences
    if reservation.user_id != auth.id {
        return Err(AppError::Forbidden);
    }

    if reservation.status != STATUS_CONFIRMED {
        return Err(AppError::BadRequest("Cette réservation est déjà annulée".into()));
    }

    if repository::exists_for_reservation(&state.db, reservation.id).await? {
        return Err(AppError::Conflict("Un certificat a déjà été déposé pour cette réservation".into()));
    }

    let id = Uuid::now_v7();
    let file_key = format!("medical-certificates/{id}.{}", upload.kind.extension());
    let size_bytes = upload.content.len() as i64;

    state.storage.put(&file_key, upload.content, upload.kind.content_type()).await?;

    let new_certificate = NewCertificate {
        id,
        reservation_id: reservation.id,
        user_id: auth.id,
        file_key: &file_key,
        file_name: &upload.file_name,
        content_type: upload.kind.content_type(),
        size_bytes,
    };

    let outcome = repository::create_and_cancel_reservation(&state.db, &new_certificate).await;

    // rien n'a été enregistré en base : le fichier ne sert plus à rien
    if !matches!(outcome, Ok(CreateOutcome::Created)) {
        if let Err(error) = state.storage.delete(&file_key).await {
            tracing::warn!("fichier orphelin {file_key} non supprimé : {error:#}");
        }
    }

    match outcome? {
        CreateOutcome::Created => {}
        CreateOutcome::ReservationNotConfirmed => {
            return Err(AppError::BadRequest("Cette réservation est déjà annulée".into()));
        }
        CreateOutcome::AlreadyExists => {
            return Err(AppError::Conflict("Un certificat a déjà été déposé pour cette réservation".into()));
        }
    }

    // comme une annulation normale : la séance payée avec un abonnement lui est rendue
    if let Some(subscription_id) = reservation.subscription_id {
        subscription_repository::refund_session(&state.db, subscription_id).await?;
    }

    let certificate = find_certificate(&state, id).await?;

    Ok((StatusCode::CREATED, Json(certificate)))
}

/// Tous les certificats (admin), les plus récents d'abord.
async fn get_certificates(
    State(state): State<AppState>,
    auth: AuthUser,
    AppQuery(query): AppQuery<CertificatesQuery>,
) -> Result<Json<Vec<MedicalCertificate>>, AppError> {
    auth.require_min_role(Role::Admin)?;

    let status = query.status.map(|status| status.as_str());
    let certificates = repository::find_all(&state.db, status).await?;

    Ok(Json(certificates))
}

/// Un certificat (admin) : infos du client et de la séance, sans le fichier.
async fn get_certificate(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>,
) -> Result<Json<MedicalCertificate>, AppError> {
    auth.require_min_role(Role::Admin)?;

    Ok(Json(find_certificate(&state, id).await?))
}

/// Le fichier du certificat (admin), affiché directement par le navigateur.
async fn download_certificate(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>,
) -> Result<Response, AppError> {
    auth.require_min_role(Role::Admin)?;

    let certificate = find_certificate(&state, id).await?;
    let content = state.storage.get(&certificate.file_key).await?;

    let disposition = format!("inline; filename=\"{}\"", header_safe_file_name(&certificate.file_name));

    Ok((
        [
            (header::CONTENT_TYPE, certificate.content_type),
            (header::CONTENT_DISPOSITION, disposition),
            // le navigateur ne doit pas deviner un autre type (ex. HTML) que celui annoncé
            (header::X_CONTENT_TYPE_OPTIONS, "nosniff".to_owned()),
        ],
        content,
    )
        .into_response())
}

/// L'admin vérifie un certificat.
/// - ACCEPTED : rien ne change, la réservation reste annulée.
/// - REJECTED : ce n'est pas un certificat valable -> la réservation redevient confirmée
///   et le crédit rendu est repris.
async fn review_certificate(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>,
    AppJson(payload): AppJson<ReviewCertificateRequest>,
) -> Result<Json<MedicalCertificate>, AppError> {
    auth.require_min_role(Role::Admin)?;

    let certificate = find_certificate(&state, id).await?;
    let not_pending = || AppError::BadRequest("Ce certificat a déjà été vérifié".into());

    match payload.status {
        ReviewDecision::Accepted => {
            if !repository::accept(&state.db, id, auth.id).await? {
                return Err(not_pending());
            }
        }
        ReviewDecision::Rejected => match repository::reject(&state.db, &certificate, auth.id).await? {
            RejectOutcome::Rejected => {}
            RejectOutcome::NotPending => return Err(not_pending()),
            RejectOutcome::ReservationConflict => {
                return Err(AppError::Conflict(
                    "Le client a déjà réservé à nouveau cette séance : la réservation ne peut pas être rétablie"
                        .into(),
                ));
            }
        },
    }

    Ok(Json(find_certificate(&state, id).await?))
}

// ---------- Outils ----------

async fn find_certificate(state: &AppState, id: Uuid) -> Result<MedicalCertificate, AppError> {
    repository::find_by_id(&state.db, id)
        .await?
        .ok_or_else(|| AppError::NotFound("Certificat introuvable".into()))
}

/// Ce que le client a envoyé dans le formulaire multipart.
#[derive(Debug)]
struct Upload {
    reservation_id: Uuid,
    file_name: String,
    kind: FileKind,
    content: Vec<u8>,
}

/// Lit et valide le formulaire. Tout est vérifié ici, AVANT le moindre accès à la base ou à S3.
async fn read_upload(mut multipart: Multipart) -> Result<Upload, AppError> {
    let mut reservation_id: Option<Uuid> = None;
    let mut file: Option<(String, Vec<u8>)> = None;

    while let Some(field) = multipart.next_field().await.map_err(multipart_error)? {
        match field.name() {
            Some("reservation_id") => {
                let text = field.text().await.map_err(multipart_error)?;
                let id = text
                    .trim()
                    .parse::<Uuid>()
                    .map_err(|_| AppError::Validation("reservation_id doit être un UUID".into()))?;
                reservation_id = Some(id);
            }
            Some("file") => {
                let file_name = field.file_name().unwrap_or_default().to_owned();
                let bytes = field.bytes().await.map_err(multipart_error)?;
                file = Some((file_name, bytes.to_vec()));
            }
            _ => {} // champ inconnu : ignoré
        }
    }

    let reservation_id =
        reservation_id.ok_or_else(|| AppError::Validation("Champ reservation_id manquant".into()))?;
    let (file_name, content) = file.ok_or_else(|| AppError::Validation("Champ file manquant".into()))?;

    if content.is_empty() {
        return Err(AppError::Validation("Le fichier est vide".into()));
    }
    if content.len() > MAX_FILE_SIZE {
        return Err(AppError::Validation("Le fichier dépasse 5 Mo".into()));
    }

    let kind = FileKind::detect(&content)
        .ok_or_else(|| AppError::Validation("Formats acceptés : PDF, JPEG ou PNG".into()))?;

    Ok(Upload {
        reservation_id,
        file_name: clean_file_name(&file_name, kind),
        kind,
        content,
    })
}

fn multipart_error(error: axum::extract::multipart::MultipartError) -> AppError {
    if error.status() == StatusCode::PAYLOAD_TOO_LARGE {
        AppError::Validation("Le fichier dépasse 5 Mo".into())
    } else {
        AppError::BadRequest(error.body_text())
    }
}

/// Types de fichiers acceptés.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum FileKind {
    Pdf,
    Jpeg,
    Png,
}

impl FileKind {
    /// Le type est deviné à partir des premiers octets du fichier ("magic bytes"),
    /// pas du Content-Type envoyé par le navigateur, qui peut mentir.
    fn detect(content: &[u8]) -> Option<Self> {
        if content.starts_with(b"%PDF-") {
            Some(FileKind::Pdf)
        } else if content.starts_with(&[0xFF, 0xD8, 0xFF]) {
            Some(FileKind::Jpeg)
        } else if content.starts_with(b"\x89PNG\r\n\x1a\n") {
            Some(FileKind::Png)
        } else {
            None
        }
    }

    fn content_type(&self) -> &'static str {
        match self {
            FileKind::Pdf => "application/pdf",
            FileKind::Jpeg => "image/jpeg",
            FileKind::Png => "image/png",
        }
    }

    fn extension(&self) -> &'static str {
        match self {
            FileKind::Pdf => "pdf",
            FileKind::Jpeg => "jpg",
            FileKind::Png => "png",
        }
    }
}

/// Nom d'origine nettoyé : sans chemin ni caractères de contrôle, 255 caractères max.
/// Vide -> "certificat.<ext>".
fn clean_file_name(raw: &str, kind: FileKind) -> String {
    let base = raw.rsplit(['/', '\\']).next().unwrap_or_default();
    let cleaned: String = base.chars().filter(|c| !c.is_control()).take(255).collect();
    let cleaned = cleaned.trim();

    if cleaned.is_empty() {
        format!("certificat.{}", kind.extension())
    } else {
        cleaned.to_owned()
    }
}

/// Nom utilisable dans le header Content-Disposition : ASCII seulement, sans guillemets.
fn header_safe_file_name(name: &str) -> String {
    name.chars()
        .map(|c| if c.is_ascii_graphic() && c != '"' && c != '\\' || c == ' ' { c } else { '_' })
        .collect()
}

#[cfg(test)]
mod tests {
    use axum::{body::Body, http::{Request, StatusCode}};
    use serde_json::json;
    use uuid::Uuid;

    use super::{clean_file_name, header_safe_file_name, FileKind};
    use crate::models::role::Role;
    use crate::repositories::health_repository::MockHealthRepository;
    use crate::repositories::user_repository::MockUserRepository;
    use crate::test_utils::{get, get_as, patch_json_as, send, test_app, token_for, users_with_role};

    const BOUNDARY: &str = "kinelineboundary";

    /// Requête multipart authentifiée. `file` = None -> pas de champ file.
    fn upload_request(token: &str, reservation_id: &str, file: Option<&[u8]>) -> Request<Body> {
        let mut body: Vec<u8> = Vec::new();
        body.extend_from_slice(
            format!(
                "--{BOUNDARY}\r\nContent-Disposition: form-data; name=\"reservation_id\"\r\n\r\n{reservation_id}\r\n"
            )
            .as_bytes(),
        );
        if let Some(content) = file {
            body.extend_from_slice(
                format!(
                    "--{BOUNDARY}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"certif.pdf\"\r\nContent-Type: application/pdf\r\n\r\n"
                )
                .as_bytes(),
            );
            body.extend_from_slice(content);
            body.extend_from_slice(b"\r\n");
        }
        body.extend_from_slice(format!("--{BOUNDARY}--\r\n").as_bytes());

        Request::post("/api/certificates")
            .header("authorization", format!("Bearer {token}"))
            .header("content-type", format!("multipart/form-data; boundary={BOUNDARY}"))
            .body(Body::from(body))
            .unwrap()
    }

    fn client_app() -> axum::Router {
        test_app(users_with_role(Role::Client), MockHealthRepository::new())
    }

    // ---------- Type de fichier ----------

    #[test]
    fn detects_pdf_jpeg_and_png() {
        assert_eq!(FileKind::detect(b"%PDF-1.7 ..."), Some(FileKind::Pdf));
        assert_eq!(FileKind::detect(&[0xFF, 0xD8, 0xFF, 0xE0, 0x00]), Some(FileKind::Jpeg));
        assert_eq!(FileKind::detect(b"\x89PNG\r\n\x1a\n...."), Some(FileKind::Png));
    }

    #[test]
    fn rejects_other_files_even_with_a_pdf_name() {
        assert_eq!(FileKind::detect(b"<html><script>alert(1)</script>"), None);
        assert_eq!(FileKind::detect(b"MZ\x90\x00"), None); // exécutable Windows
        assert_eq!(FileKind::detect(b""), None);
    }

    // ---------- Nom de fichier ----------

    #[test]
    fn file_name_loses_its_path() {
        assert_eq!(clean_file_name("C:\\Users\\moi\\certif.pdf", FileKind::Pdf), "certif.pdf");
        assert_eq!(clean_file_name("../../etc/passwd", FileKind::Pdf), "passwd");
    }

    #[test]
    fn empty_file_name_gets_a_default() {
        assert_eq!(clean_file_name("", FileKind::Png), "certificat.png");
        assert_eq!(clean_file_name("  ", FileKind::Jpeg), "certificat.jpg");
    }

    #[test]
    fn header_file_name_has_no_quotes_nor_accents() {
        assert_eq!(header_safe_file_name("mon \"certif\" été.pdf"), "mon _certif_ _t_.pdf");
    }

    // ---------- Validation du formulaire (avant tout accès à la base) ----------

    #[tokio::test]
    async fn upload_returns_401_without_token() {
        let mut request = upload_request("x", &Uuid::now_v7().to_string(), Some(b"%PDF-1.4"));
        request.headers_mut().remove("authorization");

        let (status, _) = send(test_app(MockUserRepository::new(), MockHealthRepository::new()), request).await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn upload_without_file_returns_422() {
        let token = token_for(Uuid::now_v7(), Role::Client);
        let (status, body) = send(client_app(), upload_request(&token, &Uuid::now_v7().to_string(), None)).await;

        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body["message"], "Champ file manquant");
    }

    #[tokio::test]
    async fn upload_with_invalid_reservation_id_returns_422() {
        let token = token_for(Uuid::now_v7(), Role::Client);
        let (status, _) = send(client_app(), upload_request(&token, "pas-un-uuid", Some(b"%PDF-1.4"))).await;

        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    }

    #[tokio::test]
    async fn upload_of_unsupported_file_returns_422() {
        let token = token_for(Uuid::now_v7(), Role::Client);
        let request = upload_request(&token, &Uuid::now_v7().to_string(), Some(b"<html></html>"));

        let (status, body) = send(client_app(), request).await;

        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body["message"], "Formats acceptés : PDF, JPEG ou PNG");
    }

    #[tokio::test]
    async fn upload_of_too_large_file_is_refused() {
        let token = token_for(Uuid::now_v7(), Role::Client);
        let mut content = b"%PDF-1.4".to_vec();
        content.resize(super::MAX_FILE_SIZE + 1, b'0');

        let (status, _) =
            send(client_app(), upload_request(&token, &Uuid::now_v7().to_string(), Some(&content))).await;

        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    }

    #[tokio::test]
    async fn upload_that_is_not_multipart_returns_400() {
        let token = token_for(Uuid::now_v7(), Role::Client);
        let request = crate::test_utils::post_json_as("/api/certificates", json!({}), &token);

        let (status, _) = send(client_app(), request).await;

        assert_eq!(status, StatusCode::BAD_REQUEST);
    }

    // ---------- Droits d'accès : lecture réservée à l'admin ----------

    #[tokio::test]
    async fn get_certificates_returns_401_without_token() {
        let (status, _) = send(
            test_app(MockUserRepository::new(), MockHealthRepository::new()),
            get("/api/certificates"),
        )
        .await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn read_and_review_routes_return_403_for_client_and_student() {
        for role in [Role::Client, Role::Student] {
            let token = token_for(Uuid::now_v7(), role);
            let id = Uuid::now_v7();

            for uri in [
                "/api/certificates".to_owned(),
                format!("/api/certificates/{id}"),
                format!("/api/certificates/{id}/file"),
            ] {
                let (status, _) =
                    send(test_app(users_with_role(role), MockHealthRepository::new()), get_as(&uri, &token)).await;
                assert_eq!(status, StatusCode::FORBIDDEN, "GET {uri} as {role}");
            }

            let request = patch_json_as(&format!("/api/certificates/{id}"), json!({ "status": "REJECTED" }), &token);
            let (status, _) = send(test_app(users_with_role(role), MockHealthRepository::new()), request).await;
            assert_eq!(status, StatusCode::FORBIDDEN, "PATCH as {role}");
        }
    }

    #[tokio::test]
    async fn get_certificates_with_unknown_status_returns_400() {
        let token = token_for(Uuid::now_v7(), Role::Admin);
        let (status, _) = send(
            test_app(users_with_role(Role::Admin), MockHealthRepository::new()),
            get_as("/api/certificates?status=LOST", &token),
        )
        .await;

        assert_eq!(status, StatusCode::BAD_REQUEST);
    }

    #[tokio::test]
    async fn review_with_pending_status_returns_422() {
        let token = token_for(Uuid::now_v7(), Role::Admin);
        let request =
            patch_json_as(&format!("/api/certificates/{}", Uuid::now_v7()), json!({ "status": "PENDING" }), &token);

        let (status, _) = send(test_app(users_with_role(Role::Admin), MockHealthRepository::new()), request).await;

        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    }
}
