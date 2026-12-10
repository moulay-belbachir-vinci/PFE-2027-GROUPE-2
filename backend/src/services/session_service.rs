use crate::dtos::session_request::SessionRequest;
use crate::repositories::schedule_repository::get_by_activity_id;
use crate::state::AppState;
use chrono::{Duration, NaiveDate, NaiveDateTime};
use chrono::Datelike;
use uuid::Uuid;
use crate::dtos::activity_request::ActivityRequest;
use crate::errors::AppError;
use crate::models::session::Session;
use crate::repositories::closure_repository::get_all_closure;
use crate::repositories::session_repository::{create_sessions, get_all_sessions};
use crate::repositories::session_repository::get_by_activity_id_sessions;

pub async fn get_all(state: &AppState,) -> Result<Vec<Session>, AppError>{
    let sessions = get_all_sessions(&state.db).await?;
    
    Ok(sessions)
} 
pub async fn get_by_activity_id_session(state: &AppState,activity: ActivityRequest) -> Result<Vec<Session>, AppError>{
    let sessions = get_by_activity_id_sessions(&state.db, activity.activity_id).await?;
    Ok(sessions)
}
pub async fn create(state: &AppState, request: SessionRequest,) -> Result<(), AppError>{


    if request.start_date > request.end_date {
        return Err(AppError::BadRequest(
            "La date de début doit être antérieure ou égale à la date de fin.".to_string()
        ));
    }
    let closures = get_all_closure(&state.db).await?;

    for activity_id in request.activity_id{
    let schedules = get_by_activity_id(&state.db,activity_id).await?;
    for schedule in schedules{
        let mut current_date = request.start_date;
        let d = schedule.day_of_week;
    while current_date <= request.end_date {
        let day_of_week = current_date.weekday().number_from_monday() as i16;
        if d == day_of_week {
            let is_closed = closures.iter().any(|closure| {
                closure.active
                    && closure.start_date <= current_date
                    && closure.end_date >= current_date
            });
        if !is_closed {
                let current_date_start = current_date.and_time(schedule.start_time);
                let current_date_end = current_date.and_time(schedule.end_time);
                create_sessions(&state.db, schedule.id, current_date_start, current_date_end).await?;
            }


        }
        current_date += Duration::days(1);
    }
    }
    }


    Ok(())


}