use sqlx::PgPool;

use crate::{
    models::activity_schedule::ActivitySchedule,
    repositories::schedule_repository,
};
use crate::errors::AppError;

pub async fn get_activities_with_schedules(
    db: &PgPool,
) -> Result<Vec<ActivitySchedule>, AppError> {

    let schedules = schedule_repository::get_all(db).await?;

    let mut activities: Vec<ActivitySchedule> = Vec::new();

    for schedule in schedules {
        let activity_id = schedule.activity_id;
        let activity_name = schedule.activity_name.clone();

        if let Some(activity) = activities
            .iter_mut()
            .find(|a| a.activity_id == activity_id)
        {
            activity.schedules.push(schedule);
        } else {
            activities.push(ActivitySchedule {
                activity_id,
                activity_name,
                schedules: vec![schedule],
            });
        }
    }

    Ok(activities)
}