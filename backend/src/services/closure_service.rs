use crate::dtos::closure_request::ClosureRequest;
use crate::extractors::auth_user::AuthUser;
use crate::models::closure::Closure;
use crate::models::session::Session;
use crate::repositories::closure_repository::{create_closure, get_all_closure};
use crate::repositories::session_repository::{cancel_sessions_in_period, get_all_sessions};
use crate::state::AppState;

pub async fn get_all_closures(state: &AppState,) -> Result<Vec<Closure>, sqlx::Error>{
    let closures = get_all_closure(&state.db).await?;

    Ok(closures)
}
pub async fn add_closure(state: &AppState, request: ClosureRequest,) -> Result<(), sqlx::Error>{
    cancel_sessions_in_period(&state.db,request.start_date,request.end_date).await?;

    create_closure(&state.db,request.start_date,request.end_date,request.reason).await?;

    Ok(())
}