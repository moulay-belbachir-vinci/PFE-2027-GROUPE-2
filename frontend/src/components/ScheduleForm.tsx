
import { useState, type SyntheticEvent } from "react"
import type { ActivitySchedule, SchedulRequest } from "../types/scheduleType";
import { Button } from "./kineline";

interface Props {
    onScheduleAdd: (schedule: SchedulRequest) => Promise<void>;
    activities: ActivitySchedule[]
    /** Affiche un bouton « Annuler » (popup de la page Activités) */
    onCancel?: () => void
}

const ScheduleForm = ({ onScheduleAdd, activities, onCancel }: Props) => {
    const [activity_id, setSelectedActivityId] = useState(activities[0]?.activity_id);
    const [start_time, setStart] = useState("");
    const [end_time, setEnd] = useState("");
    const [day_id, setDayId] = useState(1);
    const [error, setError] = useState<string | null>(null);

    const activitiesMap = Array.from(
        new Map(
            activities.map(activitie => [
                activitie.activity_id,
                activitie.activity_name
            ])
        ),
        ([id, name]) => ({ id, name })
    );
    const daysOfWeek = [
    "Lundi",
    "Mardi",
    "Mercredi",
    "Jeudi",
    "Vendredi",
    "Samedi"
    ];
    const handleSubmit = async(e: SyntheticEvent) => {
        e.preventDefault();
        try{
        await onScheduleAdd({
            id_activity: activity_id,
            day_of_week: day_id,
            start_time: start_time,
            end_time: end_time
        })
        } catch (error) {
        if (error instanceof Error) {
            setError(error.message);
        }
         };
    }

    // le titre et le cadre sont donnés par la popup (Modal) de la page Activités
    return (
            <form onSubmit={handleSubmit} className="space-y-5">

                <div className="space-y-2">
                    <label htmlFor="activity" className="block text-sm font-medium text-gray-700">
                        Activité
                    </label>
                    <select
                        id="activity"
                        value={activity_id}
                        onChange={(e) => setSelectedActivityId(e.target.value)}
                        required
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    >

                        {activitiesMap.map(activity => (
                            <option key={activity.id} value={activity.id}>
                                {activity.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="space-y-2">
                    <label htmlFor="day" className="block text-sm font-medium text-gray-700">
                        Jour
                    </label>
                    <select
                        id="day"
                        value={day_id}
                        onChange={(e) => setDayId(parseInt(e.target.value))}
                        required
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    >

                        {daysOfWeek.map((day, index) => (
                                <option key={index + 1} value={index + 1}>
                                    {day}
                                </option>
                    ))}
                    </select>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <label htmlFor="start" className="block text-sm font-medium text-gray-700">
                            Heure de début
                        </label>
                        <input
                            type="time"
                            value={start_time}
                            name="start"
                            id="start"
                            onChange={(e) => setStart(e.target.value)}
                            required
                            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <div className="space-y-2">
                        <label htmlFor="end" className="block text-sm font-medium text-gray-700">
                            Heure de fin
                        </label>
                        <input
                            type="time"
                            value={end_time}
                            name="end"
                            id="end"
                            onChange={(e) => setEnd(e.target.value)}
                            required
                            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                    </div>
                </div>

                   {error && (
                    <p className="text-sm text-red-600">
                        {error}
                    </p>
                )}
                <div className="flex flex-wrap gap-3">
                    <Button type="submit">
                        Ajouter le créneau
                    </Button>
                    {onCancel && (
                        <Button variant="outline" onClick={onCancel}>
                            Annuler
                        </Button>
                    )}
                </div>

            </form>
    )
}

export default ScheduleForm
