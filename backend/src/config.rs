use anyhow::Context;

#[derive(Clone)]
pub struct Config {
    pub jwt_secret: String,
    pub jwt_expiration_seconds: Option<u64>, // None = pas d'expiration
    pub port: u16,
    pub stripe_secret_key: Option<String>,
    pub stripe_webhook_secret: Option<String>,
    pub frontend_url: String,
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

        let stripe_secret_key = std::env::var("STRIPE_SECRET_KEY")
            .ok()
            .map(|v| v.trim().to_string());
        let stripe_webhook_secret = std::env::var("STRIPE_WEBHOOK_SECRET")
            .ok()
            .map(|v| v.trim().to_string());
        let frontend_url =
            std::env::var("FRONTEND_URL").unwrap_or_else(|_| "http://localhost:5173".to_string());
        Ok(Self {
            jwt_secret,
            jwt_expiration_seconds,
            port,
            stripe_secret_key,
            stripe_webhook_secret,
            frontend_url,
        })
    }
}
