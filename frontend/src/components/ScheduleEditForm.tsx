import { useState, type SyntheticEvent } from "react"
import { useNavigate } from "react-router-dom";
import type { Schedule, ScheduleUpdateRequest } from "../types/scheduleType";
import { Button, TextField } from "./kineline";

interface Props{
    onScheduleUpdate: (schedule: ScheduleUpdateRequest) => Promise<void>;
    schedule: Schedule;
    activity_name: string | undefined
}

const ScheduleEditForm = ({onScheduleUpdate,schedule, activity_name}:Props) =>{
    const navigate = useNavigate()
    const [start_time, setStart] = useState(schedule.start_time);
    const [end_time, setEnd] = useState(schedule.end_time);
    const [error, setError] = useState<string | null>(null);

    const daysOfWeek = [
    "Lundi",
    "Mardi",
    "Mercredi",
    "Jeudi",
    "Vendredi",
    "Samedi"
    ];

    const  handleSubmit = async(e: SyntheticEvent) =>{
        e.preventDefault();
        try{
         await onScheduleUpdate({
            id: schedule.id,
            id_activity: schedule.activity_id,
            day_of_week: schedule.day_of_week,
            start_time: start_time,
            end_time: end_time
        })
        } catch (error) {
        if (error instanceof Error) {
            setError(error.message);
        }
         };
    }
    return(

          <main className="mx-auto flex max-w-md flex-col gap-8 px-6 py-16">
                      <h1 className="text-4xl">Modifier un créneau</h1>

                        <h2>
                            {activity_name}
                        </h2>
                        <h3>
                            {daysOfWeek[schedule.day_of_week - 1]}
                        </h3>
                      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
                        
                
                        <TextField
                          label="Heure de début"
                          type="time"
                          value={start_time}
                          onChange={(e) => setStart(e.target.value)}
                          required
                        />
                        <TextField
                          label="Heure de fin"
                          type="time"
                          value={end_time}
                          onChange={(e) => setEnd(e.target.value)}
                          required
                        />
                            {error && (
                    <p className="text-sm text-red-600">
                        {error}
                    </p>
                )}
                        <Button type="submit">
                          Modifier
                        </Button>
                      </form>
                    </main>
        
    )
}

export default ScheduleEditForm