use chrono::{Local, NaiveDate};
use serde::Deserialize;

use crate::errors::AppError;
use crate::models::role::StaffRole;

/// Longueur minimale d'un mot de passe choisi (ou généré) par l'admin.
pub const MIN_PASSWORD_LENGTH: usize = 8;

/// Body de `POST /users` : un compte du personnel créé par un admin.
///
/// `role` est un `StaffRole` : on ne crée jamais de client ici (`"client"` -> 422).
#[derive(Deserialize)]
pub struct CreateStaffRequest {
    pub first_name: String,
    pub last_name: String,
    pub email: String,
    /// Format "AAAA-MM-JJ" (sinon 422 à la lecture du JSON)
    pub birth_date: NaiveDate,
    pub password: String,
    pub role: StaffRole,
}

impl CreateStaffRequest {
    /// Nettoie les champs (espaces autour des noms, email en minuscules) puis les vérifie.
    /// Le mot de passe n'est jamais modifié : un espace peut en faire partie.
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

fn invalid(message: impl Into<String>) -> AppError {
    AppError::Validation(message.into())
}

/// Obligatoire, 100 caractères maximum (colonne VARCHAR(100)).
pub(crate) fn check_name(field: &str, value: &str) -> Result<(), AppError> {
    if value.is_empty() {
        return Err(invalid(format!("Le {field} est obligatoire")));
    }
    if value.chars().count() > 100 {
        return Err(invalid(format!("Le {field} ne peut pas dépasser 100 caractères")));
    }
    Ok(())
}

/// Vérification simple : `quelque-chose@domaine.ext`, sans espace, 255 caractères maximum.
/// (La seule vraie vérification d'un email, c'est d'y envoyer un message.)
pub(crate) fn check_email(email: &str) -> Result<(), AppError> {
    let valid = email.chars().count() <= 255
        && !email.contains(char::is_whitespace)
        && match email.split_once('@') {
            Some((local, domain)) => {
                !local.is_empty()
                    && !domain.contains('@')
                    && domain.contains('.')
                    && !domain.starts_with('.')
                    && !domain.ends_with('.')
            }
            None => false,
        };
    if valid {
        Ok(())
    } else {
        Err(invalid("Adresse email invalide"))
    }
}

pub(crate) fn check_password(password: &str) -> Result<(), AppError> {
    if password.chars().count() < MIN_PASSWORD_LENGTH {
        return Err(invalid(format!(
            "Le mot de passe doit contenir au moins {MIN_PASSWORD_LENGTH} caractères"
        )));
    }
    Ok(())
}

/// Ni dans le futur, ni avant 1900.
pub(crate) fn check_birth_date(birth_date: NaiveDate) -> Result<(), AppError> {
    let oldest = NaiveDate::from_ymd_opt(1900, 1, 1).expect("date valide");
    if birth_date > Local::now().date_naive() || birth_date < oldest {
        return Err(invalid("Date de naissance invalide"));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::CreateStaffRequest;
    use crate::errors::AppError;
    use crate::models::role::StaffRole;

    fn request(changes: serde_json::Value) -> CreateStaffRequest {
        let mut body = json!({
            "first_name": "Jane",
            "last_name": "Doe",
            "email": "jane@kineline.be",
            "birth_date": "2000-01-01",
            "password": "motdepasse",
            "role": "student",
        });
        for (key, value) in changes.as_object().unwrap() {
            body[key] = value.clone();
        }
        serde_json::from_value(body).unwrap()
    }

    fn error_message(changes: serde_json::Value) -> String {
        match request(changes).normalized_and_validated() {
            Err(AppError::Validation(message)) => message,
            Err(other) => panic!("mauvaise erreur : {other:?}"),
            Ok(_) => panic!("aurait dû être refusé"),
        }
    }

    #[test]
    fn accepts_a_valid_request_and_normalizes_it() {
        let valid = request(json!({ "first_name": "  Jane ", "email": " Jane@KineLine.BE " }))
            .normalized_and_validated()
            .unwrap();

        assert_eq!(valid.first_name, "Jane");
        assert_eq!(valid.email, "jane@kineline.be");
        assert_eq!(valid.role, StaffRole::Student);
    }

    #[test]
    fn keeps_the_password_as_typed() {
        let valid = request(json!({ "password": " avec espaces " })).normalized_and_validated().unwrap();
        assert_eq!(valid.password, " avec espaces ");
    }

    #[test]
    fn rejects_empty_or_too_long_names() {
        assert_eq!(error_message(json!({ "first_name": "   " })), "Le prénom est obligatoire");
        assert_eq!(error_message(json!({ "last_name": "" })), "Le nom est obligatoire");
        assert_eq!(
            error_message(json!({ "last_name": "x".repeat(101) })),
            "Le nom ne peut pas dépasser 100 caractères"
        );
    }

    #[test]
    fn rejects_invalid_emails() {
        for email in ["", "jane", "jane@", "@kineline.be", "jane@kineline", "jane@.be", "jane@kineline.", "ja ne@kineline.be", "a@b@c.be"] {
            assert_eq!(error_message(json!({ "email": email })), "Adresse email invalide", "email {email:?}");
        }
    }

    #[test]
    fn rejects_short_passwords() {
        assert_eq!(
            error_message(json!({ "password": "1234567" })),
            "Le mot de passe doit contenir au moins 8 caractères"
        );
        // 8 caractères (accents compris) : accepté
        assert!(request(json!({ "password": "éééééééé" })).normalized_and_validated().is_ok());
    }

    #[test]
    fn rejects_birth_dates_in_the_future_or_before_1900() {
        assert_eq!(error_message(json!({ "birth_date": "2999-01-01" })), "Date de naissance invalide");
        assert_eq!(error_message(json!({ "birth_date": "1899-12-31" })), "Date de naissance invalide");
    }

    #[test]
    fn client_role_cannot_be_read() {
        let body = json!({
            "first_name": "Jane", "last_name": "Doe", "email": "jane@kineline.be",
            "birth_date": "2000-01-01", "password": "motdepasse", "role": "client",
        });
        assert!(serde_json::from_value::<CreateStaffRequest>(body).is_err());
    }
}
