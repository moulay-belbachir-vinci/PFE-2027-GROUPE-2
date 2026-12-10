use crate::dtos::closure_request::ClosureRequest;
use crate::dtos::closure_update_or_delete_request::ClosureUpdateOrDeleteRequest;
use crate::dtos::schedule_request::ScheduleRequest;
use crate::dtos::schedule_update_request::ScheduleUpdateRequest;
use crate::errors::AppError;
use crate::extractors::auth_user::AuthUser;
use crate::models::closure::Closure;
use crate::models::session::Session;
use crate::repositories::closure_repository::{create_closure, get_all_closure, update_closure as update_closure_repo, disabled_closure};
use crate::repositories::session_repository::{cancel_sessions_in_period, get_all_sessions};
use crate::state::AppState;

pub async fn get_all_closures(state: &AppState,) -> Result<Vec<Closure>, AppError>{
    let closures = get_all_closure(&state.db).await?;

    Ok(closures)
}
pub async fn add_closure(state: &AppState, request: ClosureRequest,) -> Result<(), AppError>{
    if request.start_date > request.end_date {
        return Err(AppError::BadRequest(
            "La date de début doit être antérieure ou égale à la date de fin.".to_string()
        ));
    }
    cancel_sessions_in_period(&state.db,request.start_date,request.end_date).await?;

    create_closure(&state.db,request.start_date,request.end_date,request.reason).await?;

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

    // Comme add_closure : les séances prévues dans la nouvelle période sont annulées
    cancel_sessions_in_period(&state.db, closure.start_date, closure.end_date).await?;

    Ok(())
}