import { useState } from "react";
import type { SessionPlanning } from "../types/sessionType";
import SessionCard from "./SessionCard";
import SessionAction from "./SessionAction";
import type { ActivitySchedule } from "../types/scheduleType";
import type { User } from "../types/auth";
import { Button } from "./kineline";

interface Props {
    sessions: SessionPlanning[];
    activities: ActivitySchedule[];
    user: User | null
    /** Ouvre la popup de génération du planning (bouton admin) */
    onGenerate?: () => void
}

type StatusFilter = "PLANNED" | "CANCELED" | "ALL";

const PlanningList = ({ sessions, activities, user, onGenerate }: Props) => {

    const [selectedActivityId, setSelectedActivityId] = useState("");
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("PLANNED");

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

    const filteredSessions = sessions.filter(session => {
        const matchesActivity = selectedActivityId
            ? session.activity_id === selectedActivityId
            : true;

        const isCanceled = session.status === "CANCELED";
        const activeFilter: StatusFilter = user?.role === "admin" ? statusFilter : "PLANNED";
        const matchesStatus =
            activeFilter === "ALL"
                ? true
                : activeFilter === "CANCELED"
                    ? isCanceled
                    : !isCanceled;

        return matchesActivity && matchesStatus;
    });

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

            {/* Filtres et actions */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4">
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

                    {user?.role === "admin" && (
                        <div>
                            <label htmlFor="status-filter" className="mr-2 font-medium">
                                Statut :
                            </label>

                            <select
                                id="status-filter"
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                                className="rounded border p-2"
                            >
                                <option value="PLANNED">Séances actives</option>
                                <option value="CANCELED">Séances annulées</option>
                                <option value="ALL">Toutes les séances</option>
                            </select>
                        </div>
                    )}
                </div>

                {user?.role === "admin" && (
                    <Button onClick={onGenerate}>
                        Générer séance
                    </Button>
                )}
            </div>       
            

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