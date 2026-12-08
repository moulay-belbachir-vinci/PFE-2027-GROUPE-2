use axum::{
    extract::State,
    http::StatusCode,
    routing::{delete, get, post},
    Json, Router,
};
use chrono::{Duration, NaiveDateTime, NaiveTime};
use serde_json::{json, Value};
use uuid::Uuid;

use crate::dtos::admin_reservation_request::AdminReservationRequest;
use crate::dtos::reservation_request::ReservationRequest;
use crate::errors::AppError;
use crate::extractors::{auth_user::AuthUser, json::{AppJson, AppPath}};
use crate::models::reservation::{Participant, Reservation, STATUS_CONFIRMED};
use crate::models::role::Role;
use crate::repositories::{reservation_repository, subscription_repository};
use crate::services::subscription_service;
use crate::state::AppState;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/reservations", post(create_reservation))
        .route("/reservations/me", get(get_my_reservations))
        .route("/reservations/admin", post(create_reservation_as_admin))
        .route("/reservations/:id", delete(cancel_reservation))
        .route(
            "/reservations/session/:session_id",
            get(get_session_participants).delete(cancel_session),
        )
}

/// UC04 / UC06 — le client connecté réserve une séance pour lui-même.
async fn create_reservation(
    State(state): State<AppState>,
    auth: AuthUser, // 401 si pas de token valide
    AppJson(payload): AppJson<ReservationRequest>, // body JSON en DERNIER
) -> Result<(StatusCode, Json<Reservation>), AppError> {
    let reservation = book(&state, auth.id, payload.session_id, payload.with_subscription, false).await?;

    Ok((StatusCode::CREATED, Json(reservation)))
}

/// UC18 — l'admin inscrit un client à une séance.
async fn create_reservation_as_admin(
    State(state): State<AppState>,
    auth: AuthUser,
    AppJson(payload): AppJson<AdminReservationRequest>,
) -> Result<(StatusCode, Json<Reservation>), AppError> {
    auth.require_min_role(Role::Admin)?; // 403 sinon

    // on vérifie que le client existe (couche Comptes)
    state
        .users
        .find_by_id(payload.user_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Utilisateur introuvable".into()))?;

    let reservation = book(&state, payload.user_id, payload.session_id, payload.with_subscription, true).await?;

    notify(&[payload.user_id], "Nouvelle réservation", "Vous avez été inscrit à une séance.").await;

    Ok((StatusCode::CREATED, Json(reservation)))
}

/// Les réservations de l'utilisateur connecté.
async fn get_my_reservations(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<Vec<Reservation>>, AppError> {
    let reservations = reservation_repository::find_by_user(&state.db, auth.id).await?;

    Ok(Json(reservations))
}

/// Les inscrits d'une séance : l'admin en a besoin pour retirer un client (UC19).
async fn get_session_participants(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(session_id): AppPath<Uuid>,
) -> Result<Json<Vec<Participant>>, AppError> {
    auth.require_min_role(Role::Admin)?;

    let session = reservation_repository::find_session(&state.db, session_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Séance introuvable".into()))?;

    let participants = reservation_repository::find_participants(&state.db, session.id).await?;

    Ok(Json(participants))
}

/// UC08 — le client annule sa réservation (en respectant le délai).
/// UC19 — l'admin retire un client d'une séance (pas de délai, le client est notifié).
async fn cancel_reservation(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(id): AppPath<Uuid>, // 400 si l'id n'est pas un UUID
) -> Result<Json<Reservation>, AppError> {
    let reservation = reservation_repository::find_by_id(&state.db, id)
        .await?
        .ok_or_else(|| AppError::NotFound("Réservation introuvable".into()))?;

    // seul le propriétaire de la réservation ou un admin peut l'annuler
    auth.require_self_or_min_role(reservation.user_id, Role::Admin)?;

    if reservation.status != STATUS_CONFIRMED {
        return Err(AppError::BadRequest("Cette réservation est déjà annulée".into()));
    }

    let is_owner = auth.id == reservation.user_id;

    if is_owner {
        // le client doit annuler avant l'heure limite
        let now = reservation_repository::now_in_belgium(&state.db).await?;
        if now > cancel_deadline(reservation.start_datetime) {
            return Err(AppError::BadRequest("Le délai d'annulation est dépassé".into()));
        }
    }

    reservation_repository::cancel(&state.db, id).await?;

    // la séance avait été payée avec un abonnement : on lui rend son crédit
    if let Some(subscription_id) = reservation.subscription_id {
        subscription_repository::refund_session(&state.db, subscription_id).await?;
    }

    if !is_owner {
        notify(&[reservation.user_id], "Réservation annulée", "Vous avez été retiré d'une séance.").await;
    }

    // on relit la réservation pour renvoyer son nouveau statut
    let reservation = reservation_repository::find_by_id(&state.db, id)
        .await?
        .ok_or_else(|| AppError::NotFound("Réservation introuvable".into()))?;

    Ok(Json(reservation))
}

/// UC20 — l'admin annule une séance : toutes les réservations sont annulées,
/// les crédits sont rendus et les inscrits sont notifiés.
async fn cancel_session(
    State(state): State<AppState>,
    auth: AuthUser,
    AppPath(session_id): AppPath<Uuid>,
) -> Result<Json<Value>, AppError> {
    auth.require_min_role(Role::Admin)?;

    let session = reservation_repository::find_session(&state.db, session_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Séance introuvable".into()))?;

    if session.status != SESSION_PLANNED {
        return Err(AppError::BadRequest("Cette séance n'est plus planifiée".into()));
    }

    // on récupère les inscrits AVANT d'annuler, pour savoir qui rembourser et prévenir
    let reservations = reservation_repository::find_confirmed_by_session(&state.db, session.id).await?;

    reservation_repository::cancel_session(&state.db, session.id).await?;

    let mut user_ids: Vec<Uuid> = Vec::new();

    for reservation in &reservations {
        if let Some(subscription_id) = reservation.subscription_id {
            subscription_repository::refund_session(&state.db, subscription_id).await?;
        }
        user_ids.push(reservation.user_id);
    }

    notify(&user_ids, "Séance annulée", "Une séance que vous aviez réservée est annulée.").await;

    Ok(Json(json!({ "canceled_reservations": reservations.len() })))
}

// ---------- Règles métier ----------

/// Statut d'une séance qui peut encore être réservée (colonne `session.status`).
const SESSION_PLANNED: &str = "PLANNED";

/// Vérifie toutes les règles puis crée la réservation.
/// `is_admin` = true : l'admin peut inscrire quelqu'un même si la séance a déjà commencé.
async fn book(
    state: &AppState,
    user_id: Uuid,
    session_id: Uuid,
    with_subscription: bool,
    is_admin: bool,
) -> Result<Reservation, AppError> {
    let session = reservation_repository::find_session(&state.db, session_id)
        .await?
        .ok_or_else(|| AppError::NotFound("Séance introuvable".into()))?;

    if session.status != SESSION_PLANNED {
        return Err(AppError::BadRequest("Cette séance n'est pas disponible".into()));
    }

    if !is_admin {
        let now = reservation_repository::now_in_belgium(&state.db).await?;
        if session.start_datetime <= now {
            return Err(AppError::BadRequest("Cette séance a déjà commencé".into()));
        }
    }

    if session.is_full() {
        return Err(AppError::BadRequest("Cette séance est complète".into()));
    }

    if reservation_repository::exists_confirmed(&state.db, user_id, session.id).await? {
        return Err(AppError::BadRequest("Une réservation existe déjà pour cette séance".into()));
    }

    // le crédit est décompté en dernier : toutes les autres vérifications sont passées.
    // La couche D (abonnements) cherche l'abonnement du client valable pour cette séance,
    // lui retire un crédit et renvoie son id ; None = aucun abonnement utilisable.
    let subscription_id = if with_subscription {
        let id = subscription_service::consume_session(state, user_id, session.id)
            .await?
            .ok_or_else(|| AppError::BadRequest("Aucun abonnement valable pour cette séance".into()))?;
        Some(id)
    } else {
        None
    };

    let created =
        reservation_repository::create(&state.db, user_id, session.id, with_subscription, subscription_id).await;

    let id = match created {
        Ok(id) => id,
        Err(error) => {
            // la réservation n'a pas pu être créée : on rend le crédit qu'on vient de décompter
            if let Some(subscription_id) = subscription_id {
                subscription_repository::refund_session(&state.db, subscription_id).await?;
            }
            return Err(error.into());
        }
    };

    let reservation = reservation_repository::find_by_id(&state.db, id)
        .await?
        .ok_or_else(|| AppError::NotFound("Réservation introuvable".into()))?;

    Ok(reservation)
}

/// Heure limite pour annuler une réservation (UC08) :
/// - séance du matin (avant 12h)  -> la veille à 20h
/// - séance de l'après-midi / du soir -> le jour même à 12h
fn cancel_deadline(session_start: NaiveDateTime) -> NaiveDateTime {
    let noon = NaiveTime::from_hms_opt(12, 0, 0).unwrap();
    let eight_pm = NaiveTime::from_hms_opt(20, 0, 0).unwrap();

    if session_start.time() < noon {
        let day_before = session_start.date() - Duration::days(1);
        day_before.and_time(eight_pm)
    } else {
        session_start.date().and_time(noon)
    }
}

// ---------- BOUCHON (à remplacer par le vrai code de la couche E) ----------

/// TODO couche E (Notifications) : enregistrer une notification pour ces utilisateurs.
async fn notify(user_ids: &[Uuid], title: &str, message: &str) {
    tracing::info!("[bouchon] notification \"{title}\" ({message}) pour {} utilisateur(s)", user_ids.len());
}

#[cfg(test)]
mod tests {
    use axum::{body::Body, http::{Request, StatusCode}};
    use chrono::{NaiveDate, NaiveDateTime};
    use serde_json::json;
    use uuid::Uuid;

    use super::cancel_deadline;
    use crate::models::role::Role;
    use crate::repositories::health_repository::MockHealthRepository;
    use crate::repositories::user_repository::MockUserRepository;
    use crate::test_utils::{get, get_as, post_json, send, test_app, token_for, users_with_role};

    fn datetime(day: u32, hour: u32, minute: u32) -> NaiveDateTime {
        NaiveDate::from_ymd_opt(2026, 12, day)
            .unwrap()
            .and_hms_opt(hour, minute, 0)
            .unwrap()
    }

    // ---------- Délai d'annulation (UC08) ----------

    #[test]
    fn evening_session_can_be_canceled_until_noon_the_same_day() {
        assert_eq!(cancel_deadline(datetime(9, 18, 30)), datetime(9, 12, 0));
    }

    #[test]
    fn morning_session_can_be_canceled_until_8pm_the_day_before() {
        assert_eq!(cancel_deadline(datetime(10, 9, 45)), datetime(9, 20, 0));
    }

    #[test]
    fn session_starting_at_noon_counts_as_afternoon() {
        assert_eq!(cancel_deadline(datetime(9, 12, 0)), datetime(9, 12, 0));
    }

    // ---------- Droits d'accès ----------
    // (le mock ne connaît que le rôle de l'utilisateur et la base de test n'existe pas :
    //  ces tests prouvent que la requête est refusée AVANT tout accès aux données)

    #[tokio::test]
    async fn get_my_reservations_returns_401_without_token() {
        let (status, body) = send(
            test_app(MockUserRepository::new(), MockHealthRepository::new()),
            get("/api/reservations/me"),
        )
        .await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
        assert_eq!(body["code"], "unauthorized");
    }

    #[tokio::test]
    async fn create_reservation_returns_401_without_token() {
        let request = post_json(
            "/api/reservations",
            json!({ "session_id": Uuid::now_v7(), "with_subscription": false }),
        );

        let (status, _) =
            send(test_app(MockUserRepository::new(), MockHealthRepository::new()), request).await;

        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn admin_routes_return_403_for_client_and_student() {
        for role in [Role::Client, Role::Student] {
            let token = token_for(Uuid::now_v7(), role);

            // POST /reservations/admin
            let request = Request::post("/api/reservations/admin")
                .header("authorization", format!("Bearer {token}"))
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({
                        "user_id": Uuid::now_v7(),
                        "session_id": Uuid::now_v7(),
                        "with_subscription": false,
                    })
                    .to_string(),
                ))
                .unwrap();
            let (status, _) =
                send(test_app(users_with_role(role), MockHealthRepository::new()), request).await;
            assert_eq!(status, StatusCode::FORBIDDEN, "role {role}");

            // GET /reservations/session/:session_id
            let request = get_as(&format!("/api/reservations/session/{}", Uuid::now_v7()), &token);
            let (status, _) =
                send(test_app(users_with_role(role), MockHealthRepository::new()), request).await;
            assert_eq!(status, StatusCode::FORBIDDEN, "role {role}");

            // DELETE /reservations/session/:session_id
            let request = Request::delete(format!("/api/reservations/session/{}", Uuid::now_v7()))
                .header("authorization", format!("Bearer {token}"))
                .body(Body::empty())
                .unwrap();
            let (status, _) =
                send(test_app(users_with_role(role), MockHealthRepository::new()), request).await;
            assert_eq!(status, StatusCode::FORBIDDEN, "role {role}");
        }
    }
}
