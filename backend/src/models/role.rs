use std::fmt;
use std::str::FromStr;

use serde::{Deserialize, Serialize};

/// Rôles de Kineline, du moins au plus privilégié.
///
/// L'ordre de déclaration EST la hiérarchie : `derive(PartialOrd, Ord)` compare les variantes
/// dans l'ordre où elles sont écrites, donc `Client < Student < Admin`.
/// Ne pas réordonner sans le vouloir !
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")] // "client", "student", "admin" en JSON (et dans le JWT)
pub enum Role {
    Client,
    Student,
    Admin,
}

impl Role {
    /// Valeur stockée en base (colonne `users.role`).
    pub fn as_str(&self) -> &'static str {
        match self {
            Role::Client => "client",
            Role::Student => "student",
            Role::Admin => "admin",
        }
    }
}

impl fmt::Display for Role {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

/// Permet `"admin".parse::<Role>()`.
impl FromStr for Role {
    type Err = anyhow::Error;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value {
            "client" => Ok(Role::Client),
            "student" => Ok(Role::Student),
            "admin" => Ok(Role::Admin),
            other => Err(anyhow::anyhow!("unknown role: {other}")),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::Role;

    #[test]
    fn roles_are_ordered_client_student_admin() {
        assert!(Role::Client < Role::Student);
        assert!(Role::Student < Role::Admin);
        assert!(Role::Admin >= Role::Student);
    }

    #[test]
    fn parse_and_display_round_trip() {
        for role in [Role::Client, Role::Student, Role::Admin] {
            assert_eq!(role.as_str().parse::<Role>().unwrap(), role);
            assert_eq!(role.to_string(), role.as_str());
        }
    }

    #[test]
    fn parse_rejects_unknown_role() {
        assert!("user".parse::<Role>().is_err());
        assert!("Admin".parse::<Role>().is_err());
    }

    #[test]
    fn serializes_in_lowercase() {
        assert_eq!(serde_json::to_string(&Role::Student).unwrap(), "\"student\"");
        assert_eq!(serde_json::from_str::<Role>("\"admin\"").unwrap(), Role::Admin);
    }
}
