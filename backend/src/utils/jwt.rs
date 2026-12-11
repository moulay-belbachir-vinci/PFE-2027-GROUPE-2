use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::config::Config;
use crate::models::role::Role;

#[derive(Debug, Serialize, Deserialize)]
pub struct Claims {
    pub sub: Uuid,    //subject: l'id de l'utilisateur
    pub role: Role,
    pub iat: u64,     //issued at: date de création
    #[serde(skip_serializing_if = "Option::is_none")]
    pub exp: Option<u64>,
}

pub fn create_token(user_id: Uuid, role: Role, config: &Config) -> anyhow::Result<String> {
    let now = jsonwebtoken::get_current_timestamp();

    let claims = Claims {
        sub: user_id,
        role,
        iat: now,
        exp: config.jwt_expiration_seconds.map(|seconds| now + seconds),
    };

    let token = encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(config.jwt_secret.as_bytes())?,
    )?;

    Ok(token)
}

pub fn verify_token(token: &str, config: &Config) -> anyhow::Result<Claims> {
    let mut validation = Validation::default();
    // Par défaut, jsonwebtoken EXIGE un claim "exp", on le rend facultatif
    validation.required_spec_claims.remove("exp");

    let data = decode::<Claims>(
        token,
        &DecodingKey::from_secret(config.jwt_secret.as_bytes())?,
        &validation,
    )?;

    Ok(data.claims)
}