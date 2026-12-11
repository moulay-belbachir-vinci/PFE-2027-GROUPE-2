import type { ActivitySchedule } from '../types/scheduleType'

async function getAllActivitiesWithSchedules(): Promise<ActivitySchedule[]> {
    try {
        const response = await fetch("/api/activity/schedules");
        if(!response.ok) throw new Error(`error`);

        const schedules = await response.json();
         if (!schedules || !Array.isArray(schedules)) {
         throw new Error("Invalid data");
        }
        return schedules;
    } catch (error) {
        console.error(error);
        throw error;
    }
}

export {getAllActivitiesWithSchedules}