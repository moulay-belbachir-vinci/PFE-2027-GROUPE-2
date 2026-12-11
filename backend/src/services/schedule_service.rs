use axum::extract::State;
use uuid::Uuid;
use crate::dtos::schedule_request::ScheduleRequest;
use crate::dtos::schedule_update_request::ScheduleUpdateRequest;
use crate::errors::AppError;
use crate::repositories::schedule_repository::{create_schedules, disabled_schedule, has_schedule_conflict, update_schedule as update_schedule_repo};
use crate::state::AppState;

pub async fn add_schedules(state: &AppState, schedule: ScheduleRequest) -> Result<(), AppError>{
    if schedule.start_time >= schedule.end_time {
        return Err(AppError::BadRequest(
            "L'heure de début doit être antérieure à l'heure de fin.".to_string()
        ));
    }


    let conflict = has_schedule_conflict(
        &state.db,
        Uuid::nil(),
        schedule.id_activity,
        schedule.day_of_week,
        schedule.start_time,
        schedule.end_time
    ).await?;
    println!("CONFLICT VALUE: {}", conflict);
    if conflict {
        println!("CONFLICT DETECTED");
        return Err(AppError::BadRequest(
            "Ce créneau chevauche un autre créneau existant.".to_string()
        ));
    }

    create_schedules(&state.db,schedule.id_activity,schedule.day_of_week,schedule.start_time,schedule.end_time).await?;

    Ok(())
}

pub async fn disable_schedule(state: &AppState, schedule: ScheduleRequest) -> Result<(), AppError>{
    let rows = disabled_schedule(
        &state.db,
        schedule.id_activity,
        schedule.day_of_week,
        schedule.start_time,
        schedule.end_time
    ).await?;

    if rows == 0 {
        return Err(AppError::BadRequest(
            "Ce créneau n'existe pas.".to_string()
        ));
    }

    Ok(())
}

pub async fn update_schedule(state: &AppState, schedule: ScheduleUpdateRequest) -> Result<(), AppError>{
    if schedule.start_time >= schedule.end_time {
        return Err(AppError::BadRequest(
            "L'heure de début doit être antérieure à l'heure de fin.".to_string()
        ));
    }
    let conflict = has_schedule_conflict(
        &state.db,
        schedule.id,
        schedule.id_activity,
        schedule.day_of_week,
        schedule.start_time,
        schedule.end_time
    ).await?;

    if conflict {
        return Err(AppError::BadRequest(
            "Ce créneau chevauche un autre créneau existant.".to_string()
        ));
    }
    let rows = update_schedule_repo(
        &state.db,
        schedule.id,
        schedule.id_activity,
        schedule.day_of_week,
        schedule.start_time,
        schedule.end_time
    ).await?;

    if rows == 0 {
        return Err(AppError::BadRequest(
            "Ce créneau n'existe pas.".to_string()
        ));
    }

    Ok(())
}