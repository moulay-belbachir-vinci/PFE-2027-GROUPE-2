use async_trait::async_trait;
use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
use reqwest::Client;
use serde_json::json;

use crate::config::MailjetConfig;

#[cfg(test)]
use mockall::automock;

const MAILJET_SEND_URL: &str = "https://api.mailjet.com/v3.1/send";
const KINELINE_LOGO_PNG: &[u8] = include_bytes!("../../assets/kineline-logo-white.png");

/// Service d'envoi d'e-mails, mockable dans les tests unitaires.
#[cfg_attr(test, automock)]
#[async_trait]
pub trait EmailService: Send + Sync {
    async fn send_email(
        &self,
        to_email: &str,
        to_name: &str,
        subject: &str,
        text_body: &str,
        html_body: &str,
    ) -> anyhow::Result<()>;
}

pub struct MailjetEmailService {
    client: Client,
    config: Option<MailjetConfig>,
}

impl MailjetEmailService {
    pub fn new(config: Option<MailjetConfig>) -> Self {
        Self {
            client: Client::new(),
            config,
        }
    }
}

#[async_trait]
impl EmailService for MailjetEmailService {
    async fn send_email(
        &self,
        to_email: &str,
        to_name: &str,
        subject: &str,
        text_body: &str,
        html_body: &str,
    ) -> anyhow::Result<()> {
        let Some(cfg) = &self.config else {
            tracing::info!(
                "[mailjet non configuré] Email vers {to_email} ({to_name}) — sujet: \"{subject}\""
            );
            return Ok(());
        };

        let payload = json!({
            "Messages": [
                {
                    "From": {
                        "Email": cfg.sender_email,
                        "Name": cfg.sender_name,
                    },
                    "To": [
                        {
                            "Email": to_email,
                            "Name": to_name,
                        }
                    ],
                    "Subject": subject,
                    "TextPart": text_body,
                    "HTMLPart": html_body,
                    "InlinedAttachments": [
                        {
                            "ContentType": "image/png",
                            "Filename": "kineline-logo.png",
                            "ContentID": "kineline-logo",
                            "Base64Content": BASE64_STANDARD.encode(KINELINE_LOGO_PNG),
                        }
                    ],
                }
            ]
        });

        let response = self
            .client
            .post(MAILJET_SEND_URL)
            .basic_auth(&cfg.api_key, Some(&cfg.api_secret))
            .json(&payload)
            .send()
            .await?;

        if !response.status().is_success() {
            let status = response.status();
            let body = response.text().await.unwrap_or_default();
            anyhow::bail!("Mailjet API error ({status}): {body}");
        }

        Ok(())
    }
}
