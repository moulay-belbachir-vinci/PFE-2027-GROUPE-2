use std::collections::HashMap;
use uuid::Uuid;

use crate::models::reservation::Reservation;
use crate::state::AppState;

fn format_slot(reservation: &Reservation) -> (String, String, String) {
    let date = reservation.start_datetime.format("%d/%m/%Y").to_string();
    let start = reservation.start_datetime.format("%H:%M").to_string();
    let end = reservation.end_datetime.format("%H:%M").to_string();
    (date, start, end)
}

fn escape_html(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn detail_row(label: &str, value: &str, highlight: bool) -> String {
    let value_cell = if highlight {
        format!(
            "<span style=\"display:inline-block;background:#e0fe08;color:#005258;padding:3px 10px;font-weight:800;font-size:13px;text-transform:uppercase;letter-spacing:0.4px;\">{}</span>",
            escape_html(value)
        )
    } else {
        format!(
            "<span style=\"color:#1e1e1e;font-weight:700;font-size:14px;\">{}</span>",
            escape_html(value)
        )
    };

    format!(
        "<tr>\
          <td style=\"padding:10px 14px;border-bottom:1px solid #e8e8e8;color:#666666;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.4px;width:34%;\">{}</td>\
          <td style=\"padding:10px 14px;border-bottom:1px solid #e8e8e8;\">{value_cell}</td>\
        </tr>",
        escape_html(label)
    )
}

fn render_kineline_email_shell(
    heading: &str,
    first_name: &str,
    intro: &str,
    body_block: &str,
    cta_label: &str,
    cta_url: &str,
    footer_note: &str,
) -> String {
    format!(
        r#"<!DOCTYPE html>
<html lang="fr">
<body style="margin:0;padding:24px 12px;background-color:#f4f4f4;font-family:'Poppins',Helvetica,Arial,sans-serif;color:#666666;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background-color:#ffffff;border-top:4px solid #e0fe08;">
    <tr>
      <td style="background-color:#043a3f;padding:22px 28px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="line-height:0;">
              <img src="cid:kineline-logo" alt="Kineline" height="34" style="display:block;height:34px;width:auto;border:0;color:#ffffff;font-size:22px;font-weight:800;letter-spacing:1px;" />
            </td>
            <td align="right" style="font-size:11px;font-weight:700;letter-spacing:1px;color:#e4ded4;text-transform:uppercase;">
              Espace Client
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <h2 style="margin:0 0 14px;color:#005258;font-size:20px;font-weight:800;line-height:1.2;text-transform:uppercase;letter-spacing:0.4px;">
          {heading}
        </h2>
        <p style="margin:0 0 10px;color:#1e1e1e;font-size:15px;font-weight:600;">
          Bonjour {name},
        </p>
        <p style="margin:0 0 20px;color:#666666;font-size:15px;line-height:1.6;">
          {intro}
        </p>
        {body_block}
        <table role="presentation" cellspacing="0" cellpadding="0">
          <tr>
            <td style="background-color:#e0fe08;">
              <a href="{cta_url}" style="display:inline-block;padding:12px 22px;color:#005258;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:0.6px;text-decoration:none;">
                {cta_label}
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="background-color:#022a2e;padding:16px 28px;color:#e4ded4;font-size:12px;line-height:1.5;">
        <strong style="color:#ffffff;">KineLine</strong> · Chaussée de Bruxelles, Waterloo<br />
        {footer_note}
      </td>
    </tr>
  </table>
</body>
</html>"#,
        heading = escape_html(heading),
        name = escape_html(first_name),
        intro = escape_html(intro),
        body_block = body_block,
        cta_label = escape_html(cta_label),
        cta_url = escape_html(cta_url),
        footer_note = escape_html(footer_note),
    )
}

fn build_recap_html(
    first_name: &str,
    heading: &str,
    intro: &str,
    activity: &str,
    date: &str,
    start: &str,
    end: &str,
    frontend_url: &str,
    details: &[(&str, &str)],
) -> String {
    let mut rows = String::new();
    rows.push_str(&detail_row("Cours", activity, false));
    rows.push_str(&detail_row("Date", date, false));
    rows.push_str(&detail_row("Horaire", &format!("{start} - {end}"), false));
    for (label, val) in details {
        rows.push_str(&detail_row(label, val, *label == "Statut"));
    }

    let body_block = format!(
        r#"<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f4f4;border-left:4px solid #005258;margin:0 0 24px;">
          {rows}
        </table>"#
    );
    let cta_url = format!("{}/mes-seances", frontend_url.trim_end_matches('/'));

    render_kineline_email_shell(
        heading,
        first_name,
        intro,
        &body_block,
        "Voir mes séances »",
        &cta_url,
        "Cet e-mail a été envoyé automatiquement suite à une mise à jour de votre planning.",
    )
}

/// Envoie le code temporaire de réinitialisation de mot de passe par e-mail (charte Kineline).
pub async fn send_password_reset_code_email(
    state: &AppState,
    to_email: &str,
    first_name: &str,
    last_name: &str,
    code: &str,
) -> anyhow::Result<()> {
    let subject = "Code de réinitialisation de votre mot de passe — KineLine";
    let intro = "Vous avez demandé la réinitialisation de votre mot de passe. Saisissez le code ci-dessous dans l'application (valable 15 minutes) :";
    let text_body = format!(
        "Bonjour {first_name},\n\n{intro}\n\nCode de vérification : {code}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez simplement cet e-mail.\n\nL'équipe KineLine"
    );

    let body_block = format!(
        r#"<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f4f4;border-left:4px solid #005258;margin:0 0 24px;">
          <tr>
            <td style="padding:20px;text-align:center;">
              <div style="font-size:11px;font-weight:700;letter-spacing:1px;color:#666666;text-transform:uppercase;margin-bottom:8px;">
                Votre code de vérification
              </div>
              <div style="display:inline-block;background-color:#e0fe08;color:#005258;padding:10px 24px;font-size:28px;font-weight:800;letter-spacing:6px;">
                {code}
              </div>
              <div style="font-size:12px;color:#666666;margin-top:10px;">
                Valable pendant 15 minutes · usage unique
              </div>
            </td>
          </tr>
        </table>"#,
        code = escape_html(code),
    );
    let cta_url = format!(
        "{}/mot-de-passe-oublie",
        state.config.frontend_url.trim_end_matches('/')
    );
    let html_body = render_kineline_email_shell(
        "Réinitialisation du mot de passe",
        first_name,
        intro,
        &body_block,
        "Saisir mon code »",
        &cta_url,
        "Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet e-mail.",
    );
    let full_name = format!("{first_name} {last_name}");

    state
        .email
        .send_email(to_email, &full_name, subject, &text_body, &html_body)
        .await
}

async fn persist_and_email(
    state: &AppState,
    user_id: Uuid,
    title: &str,
    message: &str,
    subject: &str,
    heading: &str,
    intro: &str,
    reservation: &Reservation,
    extra_details: &[(&str, &str)],
) {
    if let Err(err) = state
        .notifications
        .create_for_users(&[user_id], title, message)
        .await
    {
        tracing::error!("Erreur création notification pour {user_id}: {err}");
    }

    let user = match state.users.find_by_id(user_id).await {
        Ok(Some(u)) => u,
        Ok(None) => {
            tracing::warn!("Impossible d'envoyer l'email : utilisateur {user_id} introuvable");
            return;
        }
        Err(err) => {
            tracing::error!("Erreur lecture utilisateur {user_id} pour email: {err}");
            return;
        }
    };

    let (date, start, end) = format_slot(reservation);
    let mut text_lines = vec![
        format!("Bonjour {},", user.first_name),
        String::new(),
        intro.to_owned(),
        String::new(),
        format!("- Cours : {}", reservation.activity_name),
        format!("- Date : {date}"),
        format!("- Horaire : {start} - {end}"),
    ];
    for (label, val) in extra_details {
        text_lines.push(format!("- {label} : {val}"));
    }
    text_lines.push(String::new());
    text_lines.push("L'équipe KineLine".to_owned());

    let text_body = text_lines.join("\n");
    let html_body = build_recap_html(
        &user.first_name,
        heading,
        intro,
        &reservation.activity_name,
        &date,
        &start,
        &end,
        &state.config.frontend_url,
        extra_details,
    );
    let full_name = format!("{} {}", user.first_name, user.last_name);

    if let Err(err) = state
        .email
        .send_email(&user.email, &full_name, subject, &text_body, &html_body)
        .await
    {
        tracing::error!("Erreur envoi email Mailjet vers {}: {err}", user.email);
    }
}

/// Notifie le client (in-app + email récapitulatif) lors d'une nouvelle réservation.
pub async fn notify_reservation_created(
    state: &AppState,
    reservation: &Reservation,
    by_admin: bool,
) {
    let (date, start, end) = format_slot(reservation);
    let payment_label = if reservation.with_subscription {
        "Abonnement (1 séance décomptée)"
    } else {
        "Séance à l'unité"
    };

    let (title, message, subject, heading, intro) = if by_admin {
        (
            "Nouvelle réservation",
            format!(
                "Vous avez été inscrit au cours {} du {} ({} - {}).",
                reservation.activity_name, date, start, end
            ),
            format!("Nouvelle inscription — {}", reservation.activity_name),
            "Votre inscription est confirmée",
            "Un administrateur vous a inscrit à la séance suivante :",
        )
    } else {
        (
            "Réservation confirmée",
            format!(
                "Votre réservation pour le cours {} du {} ({} - {}) est confirmée.",
                reservation.activity_name, date, start, end
            ),
            format!("Confirmation de réservation — {}", reservation.activity_name),
            "Récapitulatif de votre réservation",
            "Votre réservation a bien été enregistrée. Voici le récapitulatif :",
        )
    };

    persist_and_email(
        state,
        reservation.user_id,
        title,
        &message,
        &subject,
        heading,
        intro,
        reservation,
        &[("Paiement", payment_label), ("Statut", "Confirmée")],
    )
    .await;
}

/// Notifie le client (in-app + email) lorsqu'un admin annule sa réservation.
pub async fn notify_reservation_canceled_by_admin(state: &AppState, reservation: &Reservation) {
    let (date, start, end) = format_slot(reservation);
    let credit_note = if reservation.with_subscription {
        " Votre crédit d'abonnement a été recrédité."
    } else {
        ""
    };
    let message = format!(
        "Votre réservation pour le cours {} du {} ({} - {}) a été annulée par l'administration.{}",
        reservation.activity_name, date, start, end, credit_note
    );
    let subject = format!("Annulation de réservation — {}", reservation.activity_name);
    let refund_label = if reservation.with_subscription {
        "Crédit d'abonnement recrédité"
    } else {
        "Séance à l'unité"
    };

    persist_and_email(
        state,
        reservation.user_id,
        "Réservation annulée",
        &message,
        &subject,
        "Votre réservation a été annulée",
        "Un administrateur a annulé votre participation à la séance suivante :",
        reservation,
        &[("Statut", "Annulée"), ("Crédit", refund_label)],
    )
    .await;
}

/// Notifie tous les inscrits (in-app + email) lorsqu'une séance complète est annulée.
pub async fn notify_session_canceled(state: &AppState, reservations: &[Reservation]) {
    if reservations.is_empty() {
        return;
    }

    // Groupement pour créer les notifications in-app en lot tout en gardant un message exact sur le crédit.
    let mut by_subscription: HashMap<bool, Vec<Uuid>> = HashMap::new();
    for r in reservations {
        by_subscription
            .entry(r.with_subscription)
            .or_default()
            .push(r.user_id);
    }

    let sample = &reservations[0];
    let (date, start, end) = format_slot(sample);

    for (with_sub, user_ids) in by_subscription {
        let credit_note = if with_sub {
            " Votre crédit d'abonnement a été recrédité."
        } else {
            ""
        };
        let message = format!(
            "La séance de {} du {} ({} - {}) a été annulée.{}",
            sample.activity_name, date, start, end, credit_note
        );
        if let Err(err) = state
            .notifications
            .create_for_users(&user_ids, "Séance annulée", &message)
            .await
        {
            tracing::error!("Erreur création notifications annulation séance: {err}");
        }
    }

    let subject = format!("Séance annulée — {}", sample.activity_name);
    for reservation in reservations {
        let user = match state.users.find_by_id(reservation.user_id).await {
            Ok(Some(u)) => u,
            Ok(None) => continue,
            Err(err) => {
                tracing::error!(
                    "Erreur lecture utilisateur {} pour email annulation séance: {err}",
                    reservation.user_id,
                );
                continue;
            }
        };

        let refund_label = if reservation.with_subscription {
            "Crédit d'abonnement recrédité"
        } else {
            "Séance à l'unité"
        };
        let intro = "La séance que vous aviez réservée a malheureusement été annulée :";
        let text_body = format!(
            "Bonjour {},\n\n{}\n\n- Cours : {}\n- Date : {}\n- Horaire : {} - {}\n- Statut : Séance annulée\n- Crédit : {}\n\nL'équipe KineLine",
            user.first_name, intro, reservation.activity_name, date, start, end, refund_label
        );
        let html_body = build_recap_html(
            &user.first_name,
            "Séance annulée",
            intro,
            &reservation.activity_name,
            &date,
            &start,
            &end,
            &state.config.frontend_url,
            &[("Statut", "Séance annulée"), ("Crédit", refund_label)],
        );
        let full_name = format!("{} {}", user.first_name, user.last_name);

        if let Err(err) = state
            .email
            .send_email(&user.email, &full_name, &subject, &text_body, &html_body)
            .await
        {
            tracing::error!("Erreur envoi email Mailjet vers {}: {err}", user.email);
        }
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use chrono::{NaiveDate, Utc};
    use mockall::predicate::{always, eq};
    use sqlx::postgres::PgPoolOptions;
    use uuid::Uuid;

    use super::*;
    use crate::dtos::user_response::UserResponse;
    use crate::repositories::health_repository::MockHealthRepository;
    use crate::repositories::notification_repository::MockNotificationRepository;
    use crate::repositories::password_reset_repository::MockPasswordResetRepository;
    use crate::repositories::user_repository::MockUserRepository;
    use crate::services::email_service::MockEmailService;
    use crate::test_utils::test_config;

    fn test_state(
        users: MockUserRepository,
        notifications: MockNotificationRepository,
        email: MockEmailService,
    ) -> AppState {
        let db = PgPoolOptions::new()
            .connect_lazy("postgres://test:test@localhost:1/test")
            .expect("lazy pool");
        AppState {
            db,
            config: test_config(),
            users: Arc::new(users),
            health: Arc::new(MockHealthRepository::new()),
            notifications: Arc::new(notifications),
            password_resets: Arc::new(MockPasswordResetRepository::new()),
            email: Arc::new(email),
            storage: Arc::new(crate::services::storage_service::MockFileStorage::new()),
        }
    }

    fn sample_reservation(user_id: Uuid, with_subscription: bool) -> Reservation {
        Reservation {
            id: Uuid::now_v7(),
            user_id,
            session_id: Uuid::now_v7(),
            with_subscription,
            subscription_id: None,
            status: "CONFIRMED".into(),
            created_at: Utc::now(),
            activity_name: "Aquabike".into(),
            start_datetime: NaiveDate::from_ymd_opt(2027, 2, 10)
                .unwrap()
                .and_hms_opt(18, 30, 0)
                .unwrap(),
            end_datetime: NaiveDate::from_ymd_opt(2027, 2, 10)
                .unwrap()
                .and_hms_opt(19, 15, 0)
                .unwrap(),
        }
    }

    fn sample_user(id: Uuid) -> UserResponse {
        UserResponse {
            id,
            first_name: "Alice".into(),
            last_name: "Dupont".into(),
            email: "alice@kineline.be".into(),
            birth_date: NaiveDate::from_ymd_opt(1995, 5, 12).unwrap(),
            role: "client".into(),
        }
    }

    #[tokio::test]
    async fn notify_reservation_created_persists_notification_and_sends_recap_email() {
        let user_id = Uuid::now_v7();
        let reservation = sample_reservation(user_id, true);
        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_create_for_users()
            .withf(move |ids, title, msg| {
                ids == [user_id]
                    && title == "Réservation confirmée"
                    && msg.contains("Aquabike")
                    && msg.contains("10/02/2027")
                    && msg.contains("18:30 - 19:15")
            })
            .returning(|_, _, _| Ok(vec![]));

        let mut users = MockUserRepository::new();
        users
            .expect_find_by_id()
            .with(eq(user_id))
            .returning(|id| Ok(Some(sample_user(id))));

        let mut email = MockEmailService::new();
        email
            .expect_send_email()
            .withf(|to_email, to_name, subject, text, html| {
                to_email == "alice@kineline.be"
                    && to_name == "Alice Dupont"
                    && subject.contains("Aquabike")
                    && text.contains("Aquabike")
                    && text.contains("10/02/2027")
                    && html.contains("18:30 - 19:15")
                    && html.contains("cid:kineline-logo")
                    && html.contains("#005258")
                    && html.contains("#e0fe08")
                    && html.contains("#043a3f")
            })
            .returning(|_, _, _, _, _| Ok(()));

        let state = test_state(users, notifications, email);
        notify_reservation_created(&state, &reservation, false).await;
    }

    #[tokio::test]
    async fn notify_session_canceled_notifies_all_users() {
        let u1 = Uuid::now_v7();
        let u2 = Uuid::now_v7();
        let r1 = sample_reservation(u1, true);
        let r2 = sample_reservation(u2, false);

        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_create_for_users()
            .times(2)
            .with(always(), eq("Séance annulée"), always())
            .returning(|_, _, _| Ok(vec![]));

        let mut users = MockUserRepository::new();
        users
            .expect_find_by_id()
            .times(2)
            .returning(|id| Ok(Some(sample_user(id))));

        let mut email = MockEmailService::new();
        email
            .expect_send_email()
            .times(2)
            .returning(|_, _, _, _, _| Ok(()));

        let state = test_state(users, notifications, email);
        notify_session_canceled(&state, &[r1, r2]).await;
    }
}
