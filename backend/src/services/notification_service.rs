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

fn build_recap_html(
    first_name: &str,
    heading: &str,
    intro: &str,
    activity: &str,
    date: &str,
    start: &str,
    end: &str,
    details: &[(&str, &str)],
) -> String {
    let rows: String = details
        .iter()
        .map(|(label, val)| {
            format!(
                "<tr><td style=\"padding:6px 12px;color:#555;\">{}</td><td style=\"padding:6px 12px;font-weight:600;\">{}</td></tr>",
                escape_html(label),
                escape_html(val)
            )
        })
        .collect();

    format!(
        r#"<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1f2937;">
  <h2 style="color:#0f5c5c;">{heading}</h2>
  <p>Bonjour {name},</p>
  <p>{intro}</p>
  <table style="width:100%;border-collapse:collapse;background:#f9fafb;border:1px solid #e5e7eb;margin:16px 0;">
    <tr><td style="padding:6px 12px;color:#555;">Cours</td><td style="padding:6px 12px;font-weight:600;">{activity}</td></tr>
    <tr><td style="padding:6px 12px;color:#555;">Date</td><td style="padding:6px 12px;font-weight:600;">{date}</td></tr>
    <tr><td style="padding:6px 12px;color:#555;">Horaire</td><td style="padding:6px 12px;font-weight:600;">{start} - {end}</td></tr>
    {rows}
  </table>
  <p style="font-size:13px;color:#6b7280;">L'équipe KineLine</p>
</div>"#,
        heading = escape_html(heading),
        name = escape_html(first_name),
        intro = escape_html(intro),
        activity = escape_html(activity),
        date = escape_html(date),
        start = escape_html(start),
        end = escape_html(end),
        rows = rows,
    )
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
            email: Arc::new(email),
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
