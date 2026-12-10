export interface Schedule {
    id: string;
    activity_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    active: boolean;
}

export interface SchedulRequest {
    id_activity: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
}

export interface ScheduleUpdateRequest {
    id: string;
    id_activity: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
}

export interface ActivitySchedule {
    activity_id: string;
    activity_name: string;
    schedules: Schedule[];
}