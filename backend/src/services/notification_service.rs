use std::collections::HashMap;
use uuid::Uuid;

use crate::models::medical_certificate::{MedicalCertificate, STATUS_ACCEPTED};
use crate::models::reservation::Reservation;
use crate::models::role::Role;
use crate::models::subscription::{SubscriptionDetails, SubscriptionStatus};
use crate::models::subscription_deferral::{SubscriptionDeferral, STATUS_APPROVED};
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
/// Inscription : envoie le lien de confirmation de l'adresse e-mail (valable 24 heures).
pub async fn send_email_verification_email(
    state: &AppState,
    to_email: &str,
    first_name: &str,
    last_name: &str,
    token: &str,
) -> anyhow::Result<()> {
    let subject = "Confirmez votre adresse e-mail — KineLine";
    let intro = "Merci pour votre inscription chez KineLine ! Pour activer votre compte, confirmez votre adresse e-mail en cliquant sur le bouton ci-dessous (lien valable 24 heures) :";
    let link = format!(
        "{}/confirmer-email?token={}",
        state.config.frontend_url.trim_end_matches('/'),
        token
    );
    let text_body = format!(
        "Bonjour {first_name},\n\n{intro}\n\n{link}\n\nSi vous n'êtes pas à l'origine de cette inscription, ignorez simplement cet e-mail.\n\nL'équipe KineLine"
    );

    let body_block = format!(
        r#"<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f4f4;border-left:4px solid #005258;margin:0 0 24px;">
          <tr>
            <td style="padding:20px;font-size:13px;color:#666666;">
              Le bouton ne fonctionne pas ? Copiez ce lien dans votre navigateur :<br>
              <span style="color:#005258;word-break:break-all;">{link}</span>
            </td>
          </tr>
        </table>"#,
        link = escape_html(&link),
    );
    let html_body = render_kineline_email_shell(
        "Bienvenue chez KineLine",
        first_name,
        intro,
        &body_block,
        "Confirmer mon adresse »",
        &link,
        "Si vous n'êtes pas à l'origine de cette inscription, ignorez simplement cet e-mail.",
    );
    let full_name = format!("{first_name} {last_name}");

    state
        .email
        .send_email(to_email, &full_name, subject, &text_body, &html_body)
        .await
}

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

struct NotificationEmail<'a> {
    user_id: Uuid,
    title: &'a str,
    message: &'a str,
    subject: &'a str,
    heading: &'a str,
    intro: &'a str,
    details: &'a [(&'a str, String)],
    cta_label: &'a str,
    cta_path: &'a str,
    footer_note: &'a str,
}

async fn send_user_notification_and_email(state: &AppState, item: NotificationEmail<'_>) {
    if let Err(err) = state
        .notifications
        .create_for_users(&[item.user_id], item.title, item.message)
        .await
    {
        tracing::error!("Erreur création notification pour {}: {err}", item.user_id);
    }

    let user = match state.users.find_by_id(item.user_id).await {
        Ok(Some(u)) => u,
        Ok(None) => {
            tracing::warn!("Impossible d'envoyer l'email : utilisateur {} introuvable", item.user_id);
            return;
        }
        Err(err) => {
            tracing::error!("Erreur lecture utilisateur {} pour email: {err}", item.user_id);
            return;
        }
    };

    let mut text_lines = vec![
        format!("Bonjour {},", user.first_name),
        String::new(),
        item.intro.to_owned(),
        String::new(),
    ];
    let mut rows = String::new();
    for (label, val) in item.details {
        text_lines.push(format!("- {label} : {val}"));
        rows.push_str(&detail_row(label, val, *label == "Statut"));
    }
    text_lines.push(String::new());
    text_lines.push("L'équipe KineLine".to_owned());

    let body_block = format!(
        r#"<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f4f4;border-left:4px solid #005258;margin:0 0 24px;">
          {rows}
        </table>"#
    );
    let cta_url = format!(
        "{}{}",
        state.config.frontend_url.trim_end_matches('/'),
        item.cta_path
    );
    let html_body = render_kineline_email_shell(
        item.heading,
        &user.first_name,
        item.intro,
        &body_block,
        item.cta_label,
        &cta_url,
        item.footer_note,
    );
    let full_name = format!("{} {}", user.first_name, user.last_name);

    if let Err(err) = state
        .email
        .send_email(
            &user.email,
            &full_name,
            item.subject,
            &text_lines.join("\n"),
            &html_body,
        )
        .await
    {
        tracing::error!("Erreur envoi email Mailjet vers {}: {err}", user.email);
    }
}

async fn notify_admins_in_app(state: &AppState, title: &str, message: &str) {
    let admins = match state.users.find_by_roles(vec![Role::Admin]).await {
        Ok(list) => list,
        Err(err) => {
            tracing::error!("Erreur lecture admins pour alerte '{title}': {err}");
            return;
        }
    };
    let admin_ids: Vec<Uuid> = admins.into_iter().map(|u| u.id).collect();
    if admin_ids.is_empty() {
        return;
    }
    if let Err(err) = state
        .notifications
        .create_for_users(&admin_ids, title, message)
        .await
    {
        tracing::error!("Erreur création alertes admin '{title}': {err}");
    }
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
    let (date, start, end) = format_slot(reservation);
    let mut details: Vec<(&str, String)> = vec![
        ("Cours", reservation.activity_name.clone()),
        ("Date", date),
        ("Horaire", format!("{start} - {end}")),
    ];
    for (label, val) in extra_details {
        details.push((*label, (*val).to_owned()));
    }

    send_user_notification_and_email(
        state,
        NotificationEmail {
            user_id,
            title,
            message,
            subject,
            heading,
            intro,
            details: &details,
            cta_label: "Voir mes séances »",
            cta_path: "/mes-seances",
            footer_note: "Cet e-mail a été envoyé automatiquement suite à une mise à jour de votre planning.",
        },
    )
    .await;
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

/// Notifie le client (in-app + email) quand l'admin approuve ou refuse sa demande de report.
pub async fn notify_subscription_deferral_reviewed(
    state: &AppState,
    deferral: &SubscriptionDeferral,
) {
    let start_fr = deferral.incapacity_start_date.format("%d/%m/%Y").to_string();
    let end_fr = deferral.incapacity_end_date.format("%d/%m/%Y").to_string();
    let period = format!("du {start_fr} au {end_fr}");
    let days_label = format!(
        "{} jour{}",
        deferral.incapacity_days,
        if deferral.incapacity_days > 1 { "s" } else { "" }
    );
    let new_end_fr = deferral
        .subscription_end_date
        .map(|d| d.format("%d/%m/%Y").to_string());
    let approved = deferral.status == STATUS_APPROVED;

    let (title, message, subject, heading, intro, status_label) = if approved {
        let end_note = new_end_fr
            .as_ref()
            .map(|d| format!(" Votre abonnement est prolongé jusqu'au {d}."))
            .unwrap_or_default();
        (
            "Demande de report approuvée",
            format!(
                "Votre demande de report pour {} ({period}, {days_label}) a été approuvée.{end_note}",
                deferral.activity_name
            ),
            format!("Report d'abonnement approuvé — {}", deferral.activity_name),
            "Demande de report approuvée",
            "Bonne nouvelle : votre certificat médical a été validé et votre abonnement a été prolongé.",
            "Approuvée",
        )
    } else {
        (
            "Demande de report refusée",
            format!(
                "Votre demande de report pour {} ({period}) a été refusée. Votre abonnement reste inchangé.",
                deferral.activity_name
            ),
            format!("Demande de report refusée — {}", deferral.activity_name),
            "Demande de report refusée",
            "Après vérification, votre demande de report d'abonnement n'a pas pu être validée.",
            "Refusée",
        )
    };

    send_user_notification_and_email(
        state,
        NotificationEmail {
            user_id: deferral.user_id,
            title,
            message: &message,
            subject: &subject,
            heading,
            intro,
            details: &{
                let mut details: Vec<(&str, String)> = vec![
                    ("Activité", deferral.activity_name.clone()),
                    ("Formule", deferral.formula_description.clone()),
                    ("Période", format!("Du {start_fr} au {end_fr}")),
                ];
                if approved {
                    details.push(("Prolongation", format!("+{days_label}")));
                    if let Some(ref end_date) = new_end_fr {
                        details.push(("Nouvelle date de fin", end_date.clone()));
                    }
                }
                details.push(("Statut", status_label.to_owned()));
                details
            },
            cta_label: "Voir mes abonnements »",
            cta_path: "/mes-abonnements",
            footer_note: "Cet e-mail a été envoyé automatiquement suite au traitement de votre demande de report.",
        },
    )
    .await;
}

/// Alerte les admins (dans la cloche) lorsqu'un client dépose un certificat médical d'absence.
pub async fn notify_admins_certificate_submitted(
    state: &AppState,
    certificate: &MedicalCertificate,
) {
    let date = certificate.start_datetime.format("%d/%m/%Y").to_string();
    let start = certificate.start_datetime.format("%H:%M").to_string();
    let end = certificate.end_datetime.format("%H:%M").to_string();
    let message = format!(
        "{} {} a déposé un certificat médical pour {} du {} ({} - {}).",
        certificate.first_name,
        certificate.last_name,
        certificate.activity_name,
        date,
        start,
        end
    );
    notify_admins_in_app(state, "Nouveau certificat médical", &message).await;
}

/// Alerte les admins (dans la cloche) lorsqu'un client dépose ou modifie une demande de report.
pub async fn notify_admins_deferral_submitted(
    state: &AppState,
    deferral: &SubscriptionDeferral,
    is_update: bool,
) {
    let start_fr = deferral.incapacity_start_date.format("%d/%m/%Y").to_string();
    let end_fr = deferral.incapacity_end_date.format("%d/%m/%Y").to_string();
    let days_label = format!(
        "{} jour{}",
        deferral.incapacity_days,
        if deferral.incapacity_days > 1 { "s" } else { "" }
    );
    let (title, action) = if is_update {
        ("Demande de report modifiée", "a modifié sa demande de report")
    } else {
        ("Nouvelle demande de report", "a demandé un report")
    };
    let message = format!(
        "{} {} {action} pour {} (du {start_fr} au {end_fr}, {days_label}).",
        deferral.first_name, deferral.last_name, deferral.activity_name
    );
    notify_admins_in_app(state, title, &message).await;
}

/// Notifie le client (in-app + email) quand un admin valide ou refuse son certificat médical.
pub async fn notify_medical_certificate_reviewed(
    state: &AppState,
    certificate: &MedicalCertificate,
) {
    let date = certificate.start_datetime.format("%d/%m/%Y").to_string();
    let start = certificate.start_datetime.format("%H:%M").to_string();
    let end = certificate.end_datetime.format("%H:%M").to_string();
    let accepted = certificate.status == STATUS_ACCEPTED;
    let has_sub = certificate.subscription_id.is_some();

    let (title, message, subject, heading, intro, status_label) = if accepted {
        (
            "Certificat médical accepté",
            format!(
                "Votre certificat médical pour la séance de {} du {date} ({start} - {end}) a été accepté.",
                certificate.activity_name
            ),
            format!("Certificat médical accepté — {}", certificate.activity_name),
            "Certificat médical accepté",
            "Votre justificatif d'absence a été vérifié et validé par l'administration.",
            "Accepté",
        )
    } else {
        let credit_note = if has_sub {
            " et le crédit d'abonnement a été repris"
        } else {
            ""
        };
        (
            "Certificat médical refusé",
            format!(
                "Votre certificat médical pour la séance de {} du {date} ({start} - {end}) a été refusé. Votre réservation a été rétablie{credit_note}.",
                certificate.activity_name
            ),
            format!("Certificat médical refusé — {}", certificate.activity_name),
            "Certificat médical refusé",
            "Votre justificatif d'absence n'a pas pu être validé : votre réservation a été rétablie.",
            "Refusé — réservation rétablie",
        )
    };

    let mut details = vec![
        ("Cours", certificate.activity_name.clone()),
        ("Date", date),
        ("Horaire", format!("{start} - {end}")),
        ("Statut", status_label.to_owned()),
    ];
    if !accepted && has_sub {
        details.push(("Crédit", "Crédit d'abonnement repris".to_owned()));
    }

    send_user_notification_and_email(
        state,
        NotificationEmail {
            user_id: certificate.user_id,
            title,
            message: &message,
            subject: &subject,
            heading,
            intro,
            details: &details,
            cta_label: "Voir mes séances »",
            cta_path: "/mes-seances",
            footer_note: "Cet e-mail a été envoyé automatiquement suite à la vérification de votre certificat médical.",
        },
    )
    .await;
}

/// Notifie le client (in-app + email) lors de l'achat en ligne d'un abonnement (Stripe).
pub async fn notify_subscription_purchased(
    state: &AppState,
    details: &SubscriptionDetails,
) {
    let sub = &details.subscription;
    let sessions_label = format!("{} séance{}", sub.remaining_sessions, if sub.remaining_sessions > 1 { "s" } else { "" });
    let is_active = sub.status == SubscriptionStatus::Active;

    let (title, message, subject, heading, intro, status_label) = if is_active {
        let validity = match (sub.start_date, sub.end_date) {
            (Some(s), Some(e)) => format!("du {} au {}", s.format("%d/%m/%Y"), e.format("%d/%m/%Y")),
            _ => "immédiatement".to_owned(),
        };
        (
            "Abonnement activé",
            format!(
                "Votre abonnement {} ({}) est actif {validity}.",
                details.activity_name, details.formula_description
            ),
            format!("Confirmation d'abonnement — {}", details.activity_name),
            "Votre abonnement est actif",
            "Votre paiement a bien été confirmé. Voici le récapitulatif de votre abonnement :",
            "Actif",
        )
    } else {
        (
            "Abonnement enregistré",
            format!(
                "Votre abonnement {} ({}) est enregistré en attente d'activation (il démarrera automatiquement à la fin de votre abonnement en cours).",
                details.activity_name, details.formula_description
            ),
            format!("Abonnement en attente d'activation — {}", details.activity_name),
            "Votre abonnement est enregistré",
            "Votre paiement a bien été confirmé. Votre nouvel abonnement démarrera automatiquement à la fin de votre abonnement en cours.",
            "En attente d'activation",
        )
    };

    let mut rows = vec![
        ("Activité", details.activity_name.clone()),
        ("Formule", details.formula_description.clone()),
        ("Séances", sessions_label),
    ];
    if let (Some(start), Some(end)) = (sub.start_date, sub.end_date) {
        rows.push((
            "Validité",
            format!("Du {} au {}", start.format("%d/%m/%Y"), end.format("%d/%m/%Y")),
        ));
    }
    rows.push(("Statut", status_label.to_owned()));

    send_user_notification_and_email(
        state,
        NotificationEmail {
            user_id: sub.user_id,
            title,
            message: &message,
            subject: &subject,
            heading,
            intro,
            details: &rows,
            cta_label: "Voir mes abonnements »",
            cta_path: "/mes-abonnements",
            footer_note: "Cet e-mail a été envoyé automatiquement suite à la confirmation de votre paiement.",
        },
    )
    .await;
}

/// Notifie le client (in-app + email) lorsqu'un admin prolonge manuellement son abonnement.
pub async fn notify_subscription_extended(
    state: &AppState,
    details: &SubscriptionDetails,
    days: i32,
) {
    let sub = &details.subscription;
    let days_label = format!("{days} jour{}", if days > 1 { "s" } else { "" });
    let new_end = sub.end_date.map(|d| d.format("%d/%m/%Y").to_string());
    let end_note = new_end
        .as_ref()
        .map(|d| format!(", jusqu'au {d}"))
        .unwrap_or_default();

    let message = format!(
        "Votre abonnement {} ({}) a été prolongé de {days_label}{end_note}.",
        details.activity_name, details.formula_description
    );
    let subject = format!("Abonnement prolongé — {}", details.activity_name);

    let mut rows = vec![
        ("Activité", details.activity_name.clone()),
        ("Formule", details.formula_description.clone()),
        ("Prolongation", format!("+{days_label}")),
    ];
    if let Some(end_date) = new_end {
        rows.push(("Nouvelle date de fin", end_date));
    }
    rows.push(("Statut", "Prolongé".to_owned()));

    send_user_notification_and_email(
        state,
        NotificationEmail {
            user_id: sub.user_id,
            title: "Abonnement prolongé",
            message: &message,
            subject: &subject,
            heading: "Votre abonnement a été prolongé",
            intro: "Un administrateur a prolongé la durée de validité de votre abonnement :",
            details: &rows,
            cta_label: "Voir mes abonnements »",
            cta_path: "/mes-abonnements",
            footer_note: "Cet e-mail a été envoyé automatiquement suite à la mise à jour de votre abonnement.",
        },
    )
    .await;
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
    use crate::repositories::subscription_deferral_repository::MockSubscriptionDeferralRepository;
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
            deferrals: Arc::new(MockSubscriptionDeferralRepository::new()),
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

    fn sample_deferral(user_id: Uuid, status: &str, end_date: Option<NaiveDate>) -> SubscriptionDeferral {
        use crate::models::subscription::SubscriptionStatus;

        SubscriptionDeferral {
            id: Uuid::now_v7(),
            subscription_id: Uuid::now_v7(),
            user_id,
            incapacity_start_date: NaiveDate::from_ymd_opt(2026, 12, 10).unwrap(),
            incapacity_end_date: NaiveDate::from_ymd_opt(2026, 12, 19).unwrap(),
            incapacity_days: 10,
            comment: None,
            file_name: "certif.pdf".into(),
            content_type: "application/pdf".into(),
            size_bytes: 1200,
            status: status.into(),
            reviewed_by: Some(Uuid::now_v7()),
            reviewed_at: Some(Utc::now()),
            created_at: Utc::now(),
            first_name: "Alice".into(),
            last_name: "Dupont".into(),
            email: "alice@kineline.be".into(),
            activity_name: "Aquagym".into(),
            formula_description: "10 séances (15 semaines)".into(),
            subscription_start_date: Some(NaiveDate::from_ymd_opt(2026, 11, 1).unwrap()),
            subscription_end_date: end_date,
            subscription_status: SubscriptionStatus::Active,
            file_key: "subscription-deferrals/test.pdf".into(),
        }
    }

    #[tokio::test]
    async fn notify_subscription_deferral_approved_persists_notification_and_sends_email() {
        let user_id = Uuid::now_v7();
        let deferral = sample_deferral(
            user_id,
            "APPROVED",
            Some(NaiveDate::from_ymd_opt(2027, 2, 3).unwrap()),
        );

        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_create_for_users()
            .withf(move |ids, title, msg| {
                ids == [user_id]
                    && title == "Demande de report approuvée"
                    && msg.contains("Aquagym")
                    && msg.contains("10/12/2026")
                    && msg.contains("19/12/2026")
                    && msg.contains("10 jours")
                    && msg.contains("03/02/2027")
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
                    && subject.contains("approuvé")
                    && text.contains("+10 jours")
                    && text.contains("03/02/2027")
                    && html.contains("/mes-abonnements")
                    && html.contains("cid:kineline-logo")
            })
            .returning(|_, _, _, _, _| Ok(()));

        let state = test_state(users, notifications, email);
        notify_subscription_deferral_reviewed(&state, &deferral).await;
    }

    #[tokio::test]
    async fn notify_subscription_deferral_rejected_persists_notification_and_sends_email() {
        let user_id = Uuid::now_v7();
        let deferral = sample_deferral(user_id, "REJECTED", None);

        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_create_for_users()
            .withf(move |ids, title, msg| {
                ids == [user_id]
                    && title == "Demande de report refusée"
                    && msg.contains("Aquagym")
                    && msg.contains("refusée")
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
            .withf(|to_email, _, subject, text, html| {
                to_email == "alice@kineline.be"
                    && subject.contains("refusée")
                    && text.contains("Refusée")
                    && html.contains("Refusée")
            })
            .returning(|_, _, _, _, _| Ok(()));

        let state = test_state(users, notifications, email);
        notify_subscription_deferral_reviewed(&state, &deferral).await;
    }

    fn sample_certificate(user_id: Uuid, status: &str, subscription_id: Option<Uuid>) -> MedicalCertificate {
        MedicalCertificate {
            id: Uuid::now_v7(),
            reservation_id: Uuid::now_v7(),
            user_id,
            file_name: "certif.pdf".into(),
            content_type: "application/pdf".into(),
            size_bytes: 1024,
            status: status.into(),
            reviewed_by: Some(Uuid::now_v7()),
            reviewed_at: Some(Utc::now()),
            created_at: Utc::now(),
            first_name: "Alice".into(),
            last_name: "Dupont".into(),
            email: "alice@kineline.be".into(),
            session_id: Uuid::now_v7(),
            activity_name: "Aquapower".into(),
            start_datetime: NaiveDate::from_ymd_opt(2027, 2, 12)
                .unwrap()
                .and_hms_opt(10, 0, 0)
                .unwrap(),
            end_datetime: NaiveDate::from_ymd_opt(2027, 2, 12)
                .unwrap()
                .and_hms_opt(10, 45, 0)
                .unwrap(),
            file_key: "medical-certificates/test.pdf".into(),
            subscription_id,
        }
    }

    fn sample_subscription_details(user_id: Uuid, status: SubscriptionStatus) -> SubscriptionDetails {
        use crate::models::subscription::Subscription;

        let (start_date, end_date) = match status {
            SubscriptionStatus::Active => (
                Some(NaiveDate::from_ymd_opt(2026, 12, 1).unwrap()),
                Some(NaiveDate::from_ymd_opt(2027, 3, 15).unwrap()),
            ),
            _ => (None, None),
        };
        SubscriptionDetails {
            subscription: Subscription {
                id: Uuid::now_v7(),
                user_id,
                formula_id: Uuid::now_v7(),
                activity_id: Uuid::now_v7(),
                price_paid_cents: 10500,
                remaining_sessions: 10,
                start_date,
                end_date,
                status,
                created_at: Utc::now(),
            },
            activity_name: "Aquabike".into(),
            formula_description: "10 séances (15 semaines)".into(),
        }
    }

    #[tokio::test]
    async fn notify_medical_certificate_reviewed_sends_notification_and_email() {
        let user_id = Uuid::now_v7();
        let accepted = sample_certificate(user_id, "ACCEPTED", None);

        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_create_for_users()
            .withf(move |ids, title, msg| {
                ids == [user_id]
                    && title == "Certificat médical accepté"
                    && msg.contains("Aquapower")
                    && msg.contains("12/02/2027")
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
            .withf(|to, _, subject, text, html| {
                to == "alice@kineline.be"
                    && subject.contains("accepté")
                    && text.contains("Accepté")
                    && html.contains("/mes-seances")
            })
            .returning(|_, _, _, _, _| Ok(()));

        notify_medical_certificate_reviewed(&test_state(users, notifications, email), &accepted).await;

        let rejected = sample_certificate(user_id, "REJECTED", Some(Uuid::now_v7()));
        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_create_for_users()
            .withf(move |ids, title, msg| {
                ids == [user_id]
                    && title == "Certificat médical refusé"
                    && msg.contains("rétablie")
                    && msg.contains("crédit d'abonnement a été repris")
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
            .withf(|_, _, subject, text, _| {
                subject.contains("refusé") && text.contains("Crédit d'abonnement repris")
            })
            .returning(|_, _, _, _, _| Ok(()));

        notify_medical_certificate_reviewed(&test_state(users, notifications, email), &rejected).await;
    }

    #[tokio::test]
    async fn notify_subscription_purchased_handles_active_and_pending() {
        let user_id = Uuid::now_v7();
        let active = sample_subscription_details(user_id, SubscriptionStatus::Active);

        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_create_for_users()
            .withf(move |ids, title, msg| {
                ids == [user_id]
                    && title == "Abonnement activé"
                    && msg.contains("01/12/2026")
                    && msg.contains("15/03/2027")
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
            .withf(|_, _, subject, text, html| {
                subject.contains("Confirmation d'abonnement")
                    && text.contains("10 séances")
                    && html.contains("/mes-abonnements")
            })
            .returning(|_, _, _, _, _| Ok(()));

        notify_subscription_purchased(&test_state(users, notifications, email), &active).await;

        let pending = sample_subscription_details(user_id, SubscriptionStatus::PendingActivation);
        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_create_for_users()
            .withf(move |ids, title, msg| {
                ids == [user_id]
                    && title == "Abonnement enregistré"
                    && msg.contains("en attente d'activation")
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
            .withf(|_, _, subject, text, _| {
                subject.contains("en attente d'activation") && text.contains("En attente d'activation")
            })
            .returning(|_, _, _, _, _| Ok(()));

        notify_subscription_purchased(&test_state(users, notifications, email), &pending).await;
    }

    #[tokio::test]
    async fn notify_subscription_extended_persists_notification_and_sends_email() {
        let user_id = Uuid::now_v7();
        let details = sample_subscription_details(user_id, SubscriptionStatus::Active);

        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_create_for_users()
            .withf(move |ids, title, msg| {
                ids == [user_id]
                    && title == "Abonnement prolongé"
                    && msg.contains("14 jours")
                    && msg.contains("15/03/2027")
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
            .withf(|_, _, subject, text, html| {
                subject.contains("Abonnement prolongé")
                    && text.contains("+14 jours")
                    && text.contains("15/03/2027")
                    && html.contains("/mes-abonnements")
            })
            .returning(|_, _, _, _, _| Ok(()));

        notify_subscription_extended(&test_state(users, notifications, email), &details, 14).await;
    }

    #[tokio::test]
    async fn notify_admins_alerts_all_admins_in_bell() {
        let admin1 = Uuid::now_v7();
        let admin2 = Uuid::now_v7();
        let cert = sample_certificate(Uuid::now_v7(), "PENDING", None);
        let deferral = sample_deferral(Uuid::now_v7(), "PENDING", None);

        let mut users = MockUserRepository::new();
        users
            .expect_find_by_roles()
            .with(eq(vec![Role::Admin]))
            .times(3)
            .returning(move |_| {
                Ok(vec![
                    UserResponse { role: "admin".into(), ..sample_user(admin1) },
                    UserResponse { role: "admin".into(), ..sample_user(admin2) },
                ])
            });

        let mut notifications = MockNotificationRepository::new();
        notifications
            .expect_create_for_users()
            .withf(move |ids, title, msg| {
                ids == [admin1, admin2]
                    && title == "Nouveau certificat médical"
                    && msg.contains("Alice Dupont")
                    && msg.contains("Aquapower")
            })
            .returning(|_, _, _| Ok(vec![]));
        notifications
            .expect_create_for_users()
            .withf(move |ids, title, msg| {
                ids == [admin1, admin2]
                    && title == "Nouvelle demande de report"
                    && msg.contains("Alice Dupont")
                    && msg.contains("Aquagym")
            })
            .returning(|_, _, _| Ok(vec![]));
        notifications
            .expect_create_for_users()
            .withf(move |ids, title, msg| {
                ids == [admin1, admin2]
                    && title == "Demande de report modifiée"
                    && msg.contains("modifié sa demande")
            })
            .returning(|_, _, _| Ok(vec![]));

        let state = test_state(users, notifications, MockEmailService::new());
        notify_admins_certificate_submitted(&state, &cert).await;
        notify_admins_deferral_submitted(&state, &deferral, false).await;
        notify_admins_deferral_submitted(&state, &deferral, true).await;
    }
}
