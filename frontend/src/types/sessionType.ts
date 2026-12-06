interface SessionPlanning {
    id: string;
    schedule_id: string;
    activity_id: string;
    activity_name: string
    start_datetime: string;
    end_datetime: string;
    capacity: number;
    status: string;
}

interface NewSessionPlanning {
    activity_id: string;
    start_date: string;
    end_date: string;
    capacity: number;
}

export type {SessionPlanning, NewSessionPlanning}