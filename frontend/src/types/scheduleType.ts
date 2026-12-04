export interface Schedule {
    id: string;
    activity_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    active: boolean;
}

export interface ActivitySchedule {
    activity_id: string;
    activity_name: string;
    schedules: Schedule[];
}