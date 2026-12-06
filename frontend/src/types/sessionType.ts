export interface SessionPlanning {
    id: string;
    schedule_id: string;
    activity_id: string;
    activity_name: string
    start_datetime: string;
    end_datetime: string;
    capacity: number;
    status: string;
}