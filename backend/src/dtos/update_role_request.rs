use serde::Deserialize;

use crate::models::role::Role;

/// Body de `PATCH /users/:id/role` : `{ "role": "student" }`.
///
/// `role` est directement un `Role` : un rôle inconnu ("user", "Admin"...) est refusé
/// à la lecture du JSON (422), avant même d'arriver dans le handler.
#[derive(Deserialize)]
pub struct UpdateRoleRequest {
    pub role: Role,
}

#[cfg(test)]
mod tests {
    use super::UpdateRoleRequest;
    use crate::models::role::Role;

    #[test]
    fn reads_a_known_role() {
        let request: UpdateRoleRequest = serde_json::from_str(r#"{ "role": "student" }"#).unwrap();
        assert_eq!(request.role, Role::Student);
    }

    #[test]
    fn rejects_unknown_or_missing_role() {
        for body in [r#"{ "role": "user" }"#, r#"{ "role": "Admin" }"#, r#"{}"#] {
            assert!(serde_json::from_str::<UpdateRoleRequest>(body).is_err(), "body {body}");
        }
    }
}
