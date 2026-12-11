use chrono::NaiveDate;
use serde::Deserialize;

use crate::dtos::create_staff_request::{check_birth_date, check_email, check_name, check_password};
use crate::errors::AppError;

/// Body de `POST /auth/register` : un client crée lui-même son compte.
///
/// Pas de champ `role` : une inscription publique crée toujours un client.
#[derive(Deserialize)]
pub struct RegisterRequest {
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    /// Format "AAAA-MM-JJ" (sinon 422 à la lecture du JSON)
    pub birth_date: NaiveDate,
    pub password: String,
}

impl RegisterRequest {
    /// Mêmes règles que la création d'un compte du personnel (voir `CreateStaffRequest`).
    pub fn normalized_and_validated(mut self) -> Result<Self, AppError> {
        self.first_name = self.first_name.trim().to_owned();
        self.last_name = self.last_name.trim().to_owned();
        self.email = self.email.trim().to_lowercase();

        check_name("prénom", &self.first_name)?;
        check_name("nom", &self.last_name)?;
        check_email(&self.email)?;
        check_password(&self.password)?;
        check_birth_date(self.birth_date)?;
        Ok(self)
    }
}

/// Body de `POST /auth/verify-email` : le jeton lu dans le lien reçu par e-mail.
#[derive(Deserialize)]
pub struct VerifyEmailRequest {
    pub token: String,
}

/// Body de `POST /auth/resend-verification`.
#[derive(Deserialize)]
pub struct ResendVerificationRequest {
    pub email: String,
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::RegisterRequest;
    use crate::errors::AppError;

    fn request(changes: serde_json::Value) -> RegisterRequest {
        let mut body = json!({
            "first_name": "Jane",
            "last_name": "Doe",
            "email": "jane@kineline.be",
            "birth_date": "2000-01-01",
            "password": "motdepasse",
        });
        for (key, value) in changes.as_object().unwrap() {
            body[key] = value.clone();
        }
        serde_json::from_value(body).unwrap()
    }

    #[test]
    fn normalizes_names_and_email() {
        let valid = request(json!({ "last_name": " Doe  ", "email": " Jane@KineLine.BE " }))
            .normalized_and_validated()
            .unwrap();
        assert_eq!(valid.last_name, "Doe");
        assert_eq!(valid.email, "jane@kineline.be");
    }

    #[test]
    fn rejects_short_password() {
        match request(json!({ "password": "court" })).normalized_and_validated() {
            Err(AppError::Validation(message)) => assert!(message.contains("8 caractères")),
            _ => panic!("aurait dû être refusé"),
        }
    }

    #[test]
    fn ignores_a_role_sent_by_the_client() {
        // un champ `role` inconnu est simplement ignoré : impossible de s'inscrire admin
        let body = json!({
            "first_name": "Jane", "last_name": "Doe", "email": "jane@kineline.be",
            "birth_date": "2000-01-01", "password": "motdepasse", "role": "admin",
        });
        assert!(serde_json::from_value::<RegisterRequest>(body).is_ok());
    }
}
