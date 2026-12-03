use anyhow::Context;

#[derive(Clone)]
pub struct Config {
    pub jwt_secret: String,
    pub jwt_expiration_seconds: Option<u64>, // None = pas d'expiration
    pub port: u16,
}

impl Config {
    pub fn from_env() -> anyhow::Result<Self> {
        let jwt_secret = std::env::var("JWT_SECRET").context("JWT_SECRET must be set")?;
        let jwt_expiration_seconds = match std::env::var("JWT_EXPIRATION_SECONDS") {
            Ok(value) => Some(
                value
                    .trim()
                    .parse()
                    .context("JWT_EXPIRATION_SECONDS must be a positive integer")?,
            ),
            Err(_) => None,
        };
        let port = match std::env::var("PORT") {
            Ok(value) => value
                .trim()
                .parse()
                .context("PORT must be a valid port number (0-65535)")?,
            Err(_) => 8080,
        };

        Ok(Self { jwt_secret, jwt_expiration_seconds, port })
    }
}