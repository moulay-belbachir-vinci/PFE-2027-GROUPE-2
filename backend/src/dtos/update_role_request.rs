use serde::Deserialize;

use crate::models::role::StaffRole;

/// Body de `PATCH /users/:id/role` : `{ "role": "student" }`.
///
/// `role` est directement un `StaffRole` : un rôle inconnu ("user", "Admin"...) ou "client"
/// est refusé à la lecture du JSON (422), avant même d'arriver dans le handler.
#[derive(Deserialize)]
pub struct UpdateRoleRequest {
    pub role: StaffRole,
}

#[cfg(test)]
mod tests {
    use super::UpdateRoleRequest;
    use crate::models::role::StaffRole;

    #[test]
    fn reads_a_known_role() {
        let request: UpdateRoleRequest = serde_json::from_str(r#"{ "role": "student" }"#).unwrap();
        assert_eq!(request.role, StaffRole::Student);
    }

    #[test]
    fn rejects_client_unknown_or_missing_role() {
        for body in [r#"{ "role": "client" }"#, r#"{ "role": "user" }"#, r#"{ "role": "Admin" }"#, r#"{}"#] {
            assert!(serde_json::from_str::<UpdateRoleRequest>(body).is_err(), "body {body}");
        }
    }
}
