use anyhow::Context;

#[derive(Clone)]
pub struct MailjetConfig {
    pub api_key: String,
    pub api_secret: String,
    pub sender_email: String,
    pub sender_name: String,
}

#[derive(Clone)]
pub struct Config {
    pub jwt_secret: String,
    pub jwt_expiration_seconds: Option<u64>, // None = pas d'expiration
    pub port: u16,
    pub mailjet: Option<MailjetConfig>,
    pub stripe_secret_key: Option<String>,
    pub stripe_webhook_secret: Option<String>,
    pub frontend_url: String,
    pub s3: S3Config,
}

/// Connexion au stockage de fichiers compatible S3 (MinIO en dev / Docker).
#[derive(Clone)]
pub struct S3Config {
    pub endpoint: String,
    pub region: String,
    pub bucket: String,
    pub access_key: String,
    pub secret_key: String,
}

impl S3Config {
    /// Valeurs par défaut = le service `minio` du docker-compose, joint depuis la machine hôte.
    pub fn from_env() -> Self {
        let var = |name: &str, default: &str| {
            std::env::var(name)
                .map(|v| v.trim().to_string())
                .unwrap_or_else(|_| default.to_string())
        };
        Self {
            endpoint: var("S3_ENDPOINT", "http://localhost:9000"),
            region: var("S3_REGION", "us-east-1"),
            bucket: var("S3_BUCKET", "kineline"),
            access_key: var("S3_ACCESS_KEY", "kineline"),
            secret_key: var("S3_SECRET_KEY", "kineline-secret"),
        }
    }
}

fn non_empty_env(name: &str) -> Option<String> {
    std::env::var(name)
        .ok()
        .map(|v| v.trim().to_owned())
        .filter(|v| !v.is_empty())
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

        let mailjet = match (
            non_empty_env("MAILJET_API_KEY"),
            non_empty_env("MAILJET_API_SECRET"),
            non_empty_env("MAILJET_SENDER_EMAIL"),
        ) {
            (Some(api_key), Some(api_secret), Some(sender_email)) => Some(MailjetConfig {
                api_key,
                api_secret,
                sender_email,
                sender_name: non_empty_env("MAILJET_SENDER_NAME")
                    .unwrap_or_else(|| "KineLine".to_owned()),
            }),
            _ => None,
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
            mailjet,
            stripe_secret_key,
            stripe_webhook_secret,
            frontend_url,
            s3: S3Config::from_env(),
        })
    }
}
