
import { useState, type SyntheticEvent } from "react"
import type { NewSessionPlanning } from "../types/sessionType"
import type { ActivitySchedule } from "../types/scheduleType";

interface Props {
    onPlanningSessionAdd: (session: NewSessionPlanning) => Promise<void>;
    activities: ActivitySchedule[]
}

const GenerateSessions = ({ onPlanningSessionAdd, activities }: Props) => {
    const [activity_id, setSelectedActivityId] = useState("");
    const [start_date, setStart] = useState("");
    const [end_date, setEnd] = useState("");
    const [capacity, setCapacity] = useState(16)

    const activitiesMap = Array.from(
        new Map(
            activities.map(activitie => [
                activitie.activity_id,
                activitie.activity_name
            ])
        ),
        ([id, name]) => ({ id, name })
    );

    const handleSubmit = (e: SyntheticEvent) => {
        e.preventDefault();
        onPlanningSessionAdd({
            activity_id, start_date, end_date, capacity
        })
    }

    return (
        <div className="mx-auto max-w-xl rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="mb-6">
                <h2 className="text-xl font-semibold text-gray-800">
                    Générer des séances
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                    Sélectionnez une activité et une période pour générer les séances.
                </p>
            </div>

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
                        <option value="">Toutes les activités</option>

                        {activitiesMap.map(activity => (
                            <option key={activity.id} value={activity.id}>
                                {activity.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <label htmlFor="start" className="block text-sm font-medium text-gray-700">
                            Date de début
                        </label>
                        <input
                            type="date"
                            value={start_date}
                            name="start"
                            id="start"
                            onChange={(e) => setStart(e.target.value)}
                            required
                            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <div className="space-y-2">
                        <label htmlFor="end" className="block text-sm font-medium text-gray-700">
                            Date de fin
                        </label>
                        <input
                            type="date"
                            value={end_date}
                            name="end"
                            id="end"
                            onChange={(e) => setEnd(e.target.value)}
                            required
                            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <label htmlFor="capacity" className="block text-sm font-medium text-gray-700">
                        Capacité maximale
                    </label>
                    <input
                        type="number"
                        value={capacity}
                        name="capacity"
                        id="capacity"
                        onChange={(e) => setCapacity(parseInt(e.target.value))}
                        required
                        className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                    <p className="text-xs text-gray-500">
                        Nombre maximum de participants par séance.
                    </p>
                </div>

                <div className="flex justify-end border-t border-gray-100 pt-4">
                    <button
                        type="submit"
                        className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                    >
                        Générer les séances
                    </button>
                </div>

            </form>
        </div>
    )
}

export default GenerateSessions
