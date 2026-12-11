use serde::Deserialize;
use hmac::{Hmac, Mac};
use sha2::Sha256;
use std::collections::HashMap;

#[derive(Debug, Deserialize)]
pub struct CheckoutSession {
    pub url: String,
}

/// A Stripe webhook event (only the fields we use).
#[derive(Debug, Deserialize)]
pub struct WebhookEvent {
    #[serde(rename = "type")]
    pub event_type: String,
    pub data: WebhookEventData,
}

#[derive(Debug, Deserialize)]
pub struct WebhookEventData {
    pub object: CompletedCheckoutSession,
}

/// this method was updated the 9 December 2026 at 00:09
/// to let strip know the total amount for a single session 
#[derive(Debug, Deserialize)]
pub struct CompletedCheckoutSession {
    pub id: String,
    #[serde(default)]
    pub metadata: HashMap<String, String>,
    #[serde(default)]
    pub amount_total: Option<i64>,
}

pub async fn create_checkout_session(
    secret_key: &str,
    amount_cents: i32,
    product_name: &str,
    success_url: &str,
    cancel_url: &str,
    metadata: &[(&str, String)],
) -> anyhow::Result<CheckoutSession> {
    let mut form: Vec<(String, String)> = vec![
        ("mode".into(), "payment".into()),
        ("success_url".into(), success_url.into()),
        ("cancel_url".into(), cancel_url.into()),
        ("line_items[0][quantity]".into(), "1".into()),
        ("line_items[0][price_data][currency]".into(), "eur".into()),
        (
            "line_items[0][price_data][unit_amount]".into(),
            amount_cents.to_string(),
        ),
        (
            "line_items[0][price_data][product_data][name]".into(),
            product_name.into(),
        ),
    ];

    for (key, value) in metadata {
        form.push((format!("metadata[{key}]"), value.clone()));
    }

    let response = reqwest::Client::new()
        .post("https://api.stripe.com/v1/checkout/sessions")
        .bearer_auth(secret_key)
        .form(&form)
        .send()
        .await?;

    if !response.status().is_success() {
        let body = response.text().await.unwrap_or_default();
        anyhow::bail!("Stripe refused the checkout session: {body}");
    }
    Ok(response.json::<CheckoutSession>().await?)
}

pub fn verify_webhook_signature(payload: &[u8], signature_header: &str, secret: &str) -> bool {

    let mut timestamp = None;
    let mut signatures = Vec::new();
    for part in signature_header.split(',') {
        match part.split_once('=') {
            Some(("t", value)) => timestamp = Some(value),
            Some(("v1", value)) => signatures.push(value),
            _ => {}
        }
    }

    let Some(timestamp) = timestamp else { return false};

    let Ok(sent_at) = timestamp.parse::<i64>() else { return false };
    if (chrono::Utc::now().timestamp() - sent_at).abs() > 300 {
        return false;
    }

    signatures.iter().any(|signature| {
        let Ok(expected) = hex:: decode(signature) else { return false };
        let Ok(mut mac) = Hmac::<Sha256>::new_from_slice(secret.as_bytes()) else { return false };
        mac.update(timestamp.as_bytes());
        mac.update(b".");
        mac.update(payload);
        mac.verify_slice(&expected).is_ok()
    })
}

