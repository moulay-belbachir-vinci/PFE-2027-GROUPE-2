interface Closure {
    id: string;
    start_date: string;
    end_date: string;
    reason: string
}

type NewClosure = Omit<Closure,"id">


export type {Closure, NewClosure}