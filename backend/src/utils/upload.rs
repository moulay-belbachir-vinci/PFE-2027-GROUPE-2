use axum::{extract::multipart::MultipartError, http::StatusCode};

use crate::errors::AppError;

/// Types de fichiers justificatifs détectés par magic bytes.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FileKind {
    Pdf,
    Jpeg,
    Png,
    Webp,
}

impl FileKind {
    /// Détecte le format à partir des premiers octets ("magic bytes") plutôt que du Content-Type.
    pub fn detect(content: &[u8]) -> Option<Self> {
        if content.starts_with(b"%PDF-") {
            Some(FileKind::Pdf)
        } else if content.starts_with(&[0xFF, 0xD8, 0xFF]) {
            Some(FileKind::Jpeg)
        } else if content.starts_with(b"\x89PNG\r\n\x1a\n") {
            Some(FileKind::Png)
        } else if content.len() >= 12 && &content[0..4] == b"RIFF" && &content[8..12] == b"WEBP" {
            Some(FileKind::Webp)
        } else {
            None
        }
    }

    pub fn content_type(&self) -> &'static str {
        match self {
            FileKind::Pdf => "application/pdf",
            FileKind::Jpeg => "image/jpeg",
            FileKind::Png => "image/png",
            FileKind::Webp => "image/webp",
        }
    }

    pub fn extension(&self) -> &'static str {
        match self {
            FileKind::Pdf => "pdf",
            FileKind::Jpeg => "jpg",
            FileKind::Png => "png",
            FileKind::Webp => "webp",
        }
    }
}

pub fn multipart_error(error: MultipartError, too_large_message: &str) -> AppError {
    if error.status() == StatusCode::PAYLOAD_TOO_LARGE {
        AppError::Validation(too_large_message.to_owned())
    } else {
        AppError::BadRequest(error.body_text())
    }
}

/// Nom d'origine nettoyé : sans chemin ni caractères de contrôle, 255 caractères max.
/// Vide -> "certificat.<ext>".
pub fn clean_file_name(raw: &str, extension: &str) -> String {
    let base = raw.rsplit(['/', '\\']).next().unwrap_or_default();
    let cleaned: String = base.chars().filter(|c| !c.is_control()).take(255).collect();
    let cleaned = cleaned.trim();

    if cleaned.is_empty() {
        format!("certificat.{extension}")
    } else {
        cleaned.to_owned()
    }
}

/// Nom utilisable dans le header Content-Disposition : ASCII seulement, sans guillemets.
pub fn header_safe_file_name(name: &str) -> String {
    name.chars()
        .map(|c| {
            if c.is_ascii_graphic() && c != '"' && c != '\\' || c == ' ' {
                c
            } else {
                '_'
            }
        })
        .collect()
}
