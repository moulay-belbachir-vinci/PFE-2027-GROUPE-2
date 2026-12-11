use axum::{
    extract::rejection::{JsonRejection, PathRejection, QueryRejection},
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde_json::json;

/// Toutes les erreurs de l'API.
///
/// Un handler qui renvoie `Result<_, AppError>` produit toujours le même format JSON :
/// `{ "code": "forbidden", "message": "..." }` avec le bon status HTTP.
#[derive(Debug)]
pub enum AppError {
    /// 400 — requête mal formée (JSON invalide, id invalide dans l'URL...)
    BadRequest(String),
    /// 401 — pas authentifié (token absent, invalide ou expiré, identifiants faux)
    Unauthorized(String),
    /// 403 — authentifié mais pas le droit
    Forbidden,
    /// 403 — identifiants corrects mais adresse e-mail pas encore confirmée (inscription)
    EmailNotVerified,
    /// 404 — ressource introuvable
    NotFound(String),
    /// 409 — conflit avec l'état actuel (ex. email déjà utilisé)
    Conflict(String),
    /// 415 — mauvais Content-Type
    UnsupportedMediaType(String),
    /// 422 — JSON valide mais champs manquants / mauvais type
    Validation(String),
    /// 500 — erreur inattendue (base, bug...). Le détail est loggé, jamais renvoyé au client.
    Internal(anyhow::Error),
}

impl AppError {
    fn parts(&self) -> (StatusCode, &'static str, String) {
        match self {
            AppError::BadRequest(m) => (StatusCode::BAD_REQUEST, "bad_request", m.clone()),
            AppError::Unauthorized(m) => (StatusCode::UNAUTHORIZED, "unauthorized", m.clone()),
            AppError::Forbidden => (
                StatusCode::FORBIDDEN,
                "forbidden",
                "Vous n'avez pas les droits nécessaires".into(),
            ),
            AppError::EmailNotVerified => (
                StatusCode::FORBIDDEN,
                "email_not_verified",
                "Veuillez confirmer votre adresse e-mail avant de vous connecter".into(),
            ),
            AppError::NotFound(m) => (StatusCode::NOT_FOUND, "not_found", m.clone()),
            AppError::Conflict(m) => (StatusCode::CONFLICT, "conflict", m.clone()),
            AppError::UnsupportedMediaType(m) => {
                (StatusCode::UNSUPPORTED_MEDIA_TYPE, "unsupported_media_type", m.clone())
            }
            AppError::Validation(m) => (StatusCode::UNPROCESSABLE_ENTITY, "validation_error", m.clone()),
            AppError::Internal(_) => (
                StatusCode::INTERNAL_SERVER_ERROR,
                "internal_error",
                "Erreur interne du serveur".into(),
            ),
        }
    }
}

/// Transforme l'erreur en réponse HTTP (appelé automatiquement par Axum).
impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        if let AppError::Internal(error) = &self {
            tracing::error!("internal error: {error:#}");
        }
        let (status, code, message) = self.parts();
        (status, Json(json!({ "code": code, "message": message }))).into_response()
    }
}

// --- Conversions automatiques : permettent d'utiliser `?` dans les handlers ---

impl From<sqlx::Error> for AppError {
    fn from(error: sqlx::Error) -> Self {
        AppError::Internal(error.into())
    }
}

impl From<anyhow::Error> for AppError {
    fn from(error: anyhow::Error) -> Self {
        AppError::Internal(error)
    }
}

/// Erreurs de lecture du body JSON (utilisé par l'extracteur `AppJson`).
impl From<JsonRejection> for AppError {
    fn from(rejection: JsonRejection) -> Self {
        match rejection.status() {
            StatusCode::UNSUPPORTED_MEDIA_TYPE => AppError::UnsupportedMediaType(rejection.body_text()),
            StatusCode::UNPROCESSABLE_ENTITY => AppError::Validation(rejection.body_text()),
            _ => AppError::BadRequest(rejection.body_text()),
        }
    }
}

/// Erreurs de lecture des paramètres d'URL (utilisé par l'extracteur `AppPath`).
impl From<PathRejection> for AppError {
    fn from(rejection: PathRejection) -> Self {
        AppError::BadRequest(rejection.body_text())
    }
}

/// Erreurs de lecture de la query string (utilisé par l'extracteur `AppQuery`).
impl From<QueryRejection> for AppError {
    fn from(rejection: QueryRejection) -> Self {
        AppError::BadRequest(rejection.body_text())
    }
}

/// Réponse des routes inexistantes (fallback du routeur).
pub async fn route_not_found() -> AppError {
    AppError::NotFound("Route introuvable".into())
}

#[cfg(test)]
mod tests {
    use axum::{http::StatusCode, response::IntoResponse};
    use http_body_util::BodyExt;
    use serde_json::{json, Value};

    use super::AppError;

    async fn render(error: AppError) -> (StatusCode, Value) {
        let response = error.into_response();
        let status = response.status();
        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        (status, serde_json::from_slice(&bytes).unwrap())
    }

    #[tokio::test]
    async fn forbidden_has_json_format() {
        let (status, body) = render(AppError::Forbidden).await;
        assert_eq!(status, StatusCode::FORBIDDEN);
        assert_eq!(body["code"], "forbidden");
        assert!(body["message"].is_string());
    }

    #[tokio::test]
    async fn internal_error_hides_details() {
        let (status, body) = render(AppError::Internal(anyhow::anyhow!("password=secret"))).await;
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(body, json!({ "code": "internal_error", "message": "Erreur interne du serveur" }));
    }

    #[tokio::test]
    async fn conflict_is_409() {
        let (status, body) = render(AppError::Conflict("Email déjà utilisé".into())).await;
        assert_eq!(status, StatusCode::CONFLICT);
        assert_eq!(body, json!({ "code": "conflict", "message": "Email déjà utilisé" }));
    }

    #[tokio::test]
    async fn sqlx_error_becomes_500() {
        let (status, _) = render(sqlx::Error::PoolTimedOut.into()).await;
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
    }
}
