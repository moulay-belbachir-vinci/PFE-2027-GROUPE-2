import { useState } from "react";
import type { SessionPlanning } from "../types/sessionType";
import SessionCard from "./SessionCard";
import SessionAction from "./SessionAction";
import type { ActivitySchedule } from "../types/scheduleType";
import { useNavigate } from "react-router";
import type { User } from "../types/auth";

interface Props {
    sessions: SessionPlanning[];
    activities: ActivitySchedule[];
    user: User | null
}

const PlanningList = ({ sessions, activities, user }: Props) => {

    const [selectedActivityId, setSelectedActivityId] = useState("");
    const navigate = useNavigate()

    // Récupérer les activités disponibles
    const activitiesMap = Array.from(
        new Map(
            activities.map(activitie => [
                activitie.activity_id,
                activitie.activity_name
            ])
        ),
        ([id, name]) => ({ id, name })
    );

    console.log("User :", user);
console.log("Role :", user?.role);
    // Filtrer les sessions selon l'activité sélectionnée
    const filteredSessions = selectedActivityId
        ? sessions.filter(session => session.activity_id === selectedActivityId)
        : sessions;

    // Regrouper les sessions par date
    const groupedSessions = filteredSessions.reduce(
        (groups, session) => {
            const date = session.start_datetime.slice(0, 10);

            if (!groups[date]) {
                groups[date] = [];
            }

            groups[date].push(session);
            return groups;
        },
        {} as Record<string, SessionPlanning[]>
    );

    const dates = Object.keys(groupedSessions).sort();

    return (
        <div className="space-y-6">

            {/* Filtre par activité */}
            <div>
                <label htmlFor="activity" className="mr-2 font-medium">
                    Activité :
                </label>

                <select
                    id="activity"
                    value={selectedActivityId}
                    onChange={(e) => setSelectedActivityId(e.target.value)}
                    className="rounded border p-2"
                >
                    <option value="">Toutes les activités</option>

                    {activitiesMap.map(activity => (
                        <option key={activity.id} value={activity.id}>
                            {activity.name}
                        </option>
                    ))}
                </select>
            </div>
            {user?.role == "admin" &&(
                    <button onClick={() => navigate("/planning/generate")}>
                        Génerer séance
                    </button>
            )}       
            

            {/* Planning */}
            {dates.length === 0 ? (
                <p>Aucune session trouvée.</p>
            ) : (
                dates.map(date => (
                    <section key={date}>
                        <h2 className="mb-3 text-lg font-semibold capitalize">
                            {new Date(`${date}T00:00:00`).toLocaleDateString(
                                "fr-BE",
                                {
                                    weekday: "long",
                                    day: "numeric",
                                    month: "long",
                                    year: "numeric"
                                }
                            )}
                        </h2>

                        <div className="space-y-3">
                            {groupedSessions[date].map(session => (
                                <SessionCard
                                    key={session.id}
                                    session={session}
                                    action={<SessionAction session={session} user={user} />}
                                />
                            ))}
                        </div>
                    </section>
                ))
            )}
        </div>
    );
};

export default PlanningList;