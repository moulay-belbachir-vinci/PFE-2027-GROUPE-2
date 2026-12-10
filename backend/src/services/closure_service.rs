use chrono::NaiveDate;
use crate::dtos::closure_request::ClosureRequest;
use crate::dtos::closure_update_or_delete_request::ClosureUpdateOrDeleteRequest;
use crate::dtos::schedule_request::ScheduleRequest;
use crate::dtos::schedule_update_request::ScheduleUpdateRequest;
use crate::errors::AppError;
use crate::extractors::auth_user::AuthUser;
use crate::models::closure::Closure;
use crate::models::session::Session;
use crate::repositories::closure_repository::{create_closure, get_all_closure, update_closure as update_closure_repo, disabled_closure};
use crate::repositories::{reservation_repository, subscription_repository};
use crate::repositories::session_repository::{find_planned_ids_in_period, get_all_sessions};
use crate::services::notification_service;
use crate::state::AppState;

pub async fn get_all_closures(state: &AppState,) -> Result<Vec<Closure>, AppError>{
    let closures = get_all_closure(&state.db).await?;

    Ok(closures)
}
async fn cancel_sessions_in_period(
    state: &AppState,
    start_date: NaiveDate,
    end_date: NaiveDate,
) -> Result<(), AppError> {

    let session_ids = find_planned_ids_in_period(
        &state.db,
        start_date,
        end_date
    ).await?;

    for session_id in session_ids {
        let reservations = reservation_repository::find_confirmed_by_session(
            &state.db,
            session_id
        ).await?;

        reservation_repository::cancel_session(
            &state.db,
            session_id
        ).await?;

        for reservation in &reservations {
            if let Some(subscription_id) = reservation.subscription_id {
                subscription_repository::refund_session(
                    &state.db,
                    subscription_id
                ).await?;
            }
        }

        notification_service::notify_session_canceled(
            state,
            &reservations
        ).await;
    }

    Ok(())
}
pub async fn add_closure(state: &AppState, request: ClosureRequest,) -> Result<(), AppError>{
    if request.start_date > request.end_date {
        return Err(AppError::BadRequest(
            "La date de début doit être antérieure ou égale à la date de fin.".to_string()
        ));
    }




    create_closure(&state.db,request.start_date,request.end_date,request.reason).await?;

    cancel_sessions_in_period(
        state,
        request.start_date,
        request.end_date
    ).await?;

    Ok(())
}


pub async fn disable_closure(state: &AppState, closure: ClosureUpdateOrDeleteRequest) -> Result<(), AppError>{
    let rows = disabled_closure(&state.db, closure.id).await?;

    if rows == 0 {
        return Err(AppError::BadRequest(
            "Cette fermeture n'existe pas.".to_string()
        ));
    }

    Ok(())
}

pub async fn update_closure(state: &AppState, closure: ClosureUpdateOrDeleteRequest) -> Result<(), AppError>{
    if closure.start_date > closure.end_date {
        return Err(AppError::BadRequest(
            "La date de début doit être antérieure ou égale à la date de fin.".to_string()
        ));
    }
    panic!("TEST UPDATE CLOSURE");
    let rows = update_closure_repo(
        &state.db,
        closure.id,
        closure.start_date,
        closure.end_date,
        closure.reason
    ).await?;

    if rows == 0 {
        return Err(AppError::BadRequest(
            "Cette fermeture n'existe pas.".to_string()
        ));
    }
    println!("Nouvelle date début : {}", closure.start_date);
    println!("Nouvelle date fin : {}", closure.end_date);
    cancel_sessions_in_period(
        state,
        closure.start_date,
        closure.end_date
    ).await?;


    Ok(())
}