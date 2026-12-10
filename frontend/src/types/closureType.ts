interface Closure {
    id: string;
    start_date: string;
    end_date: string;
    reason: string
    active: boolean
}

export interface ClosureUpdateRequest {
    id: string;
    start_date: string;
    end_date: string;
    reason: string;
}

type NewClosure = Omit<Closure,"id" | "active">


export type {Closure, NewClosure}