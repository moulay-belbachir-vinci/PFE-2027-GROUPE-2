use axum::{
    async_trait,
    extract::FromRequestParts,
    http::{header::AUTHORIZATION, request::Parts},
};
use uuid::Uuid;

use crate::errors::AppError;
use crate::models::role::Role;
use crate::state::AppState;
use crate::utils::jwt::verify_token;

/// Utilisateur connecté, lu depuis le header `Authorization: Bearer <jwt>`.
///
/// Il suffit de l'ajouter en paramètre d'un handler pour que la route exige un token valide :
/// ```ignore
/// async fn ma_route(user: AuthUser) -> Result<..., AppError> {
///     user.require_min_role(Role::Student)?; // 403 si client
///     ...
/// }
/// ```
/// Sans token valide, le handler n'est même pas appelé : Axum renvoie directement 401.
#[derive(Debug, Clone)]
pub struct AuthUser {
    pub id: Uuid,
    pub role: Role,
}

impl AuthUser {
    /// Ok si le rôle de l'utilisateur est au moins `min` (Client < Student < Admin), sinon 403.
    pub fn require_min_role(&self, min: Role) -> Result<(), AppError> {
        if self.role >= min {
            Ok(())
        } else {
            Err(AppError::Forbidden)
        }
    }

    /// Ok si l'utilisateur est `user_id` lui-même ou a au moins le rôle `min`, sinon 403.
    pub fn require_self_or_min_role(&self, user_id: Uuid, min: Role) -> Result<(), AppError> {
        if self.id == user_id {
            Ok(())
        } else {
            self.require_min_role(min)
        }
    }
}

#[async_trait]
impl FromRequestParts<AppState> for AuthUser {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, Self::Rejection> {
        let header = parts
            .headers
            .get(AUTHORIZATION)
            .ok_or_else(|| AppError::Unauthorized("Token manquant".into()))?
            .to_str()
            .map_err(|_| AppError::Unauthorized("Header Authorization invalide".into()))?;

        let token = header
            .strip_prefix("Bearer ")
            .ok_or_else(|| AppError::Unauthorized("Format attendu : Bearer <token>".into()))?;

        let claims = verify_token(token.trim(), &state.config)
            .map_err(|_| AppError::Unauthorized("Token invalide ou expiré".into()))?;

        Ok(AuthUser { id: claims.sub, role: claims.role })
    }
}

#[cfg(test)]
mod tests {
    use uuid::Uuid;

    use super::AuthUser;
    use crate::errors::AppError;
    use crate::models::role::Role;

    fn user(role: Role) -> AuthUser {
        AuthUser { id: Uuid::now_v7(), role }
    }

    #[test]
    fn require_min_role_follows_hierarchy() {
        assert!(user(Role::Admin).require_min_role(Role::Student).is_ok());
        assert!(user(Role::Student).require_min_role(Role::Student).is_ok());
        assert!(matches!(user(Role::Client).require_min_role(Role::Student), Err(AppError::Forbidden)));
        assert!(matches!(user(Role::Student).require_min_role(Role::Admin), Err(AppError::Forbidden)));
    }

    #[test]
    fn require_self_or_min_role_allows_self() {
        let client = user(Role::Client);
        assert!(client.require_self_or_min_role(client.id, Role::Admin).is_ok());
        assert!(client.require_self_or_min_role(Uuid::now_v7(), Role::Admin).is_err());
        assert!(user(Role::Admin).require_self_or_min_role(Uuid::now_v7(), Role::Admin).is_ok());
    }
}
