import type { ReactNode } from "react";
import type { SessionPlanning } from "../types/sessionType";

interface Props {
    session: SessionPlanning;
    /** Bouton affiché en bas de la carte (ex. « Réserver »), facultatif */
    action?: ReactNode;
}

const SessionCard = ({ session, action }: Props) => {

    const startTime = new Date(session.start_datetime)
        .toLocaleTimeString("fr-BE", {
            hour: "2-digit",
            minute: "2-digit"
        });

    const endTime = new Date(session.end_datetime)
        .toLocaleTimeString("fr-BE", {
            hour: "2-digit",
            minute: "2-digit"
        });

    const statusLabels: Record<string, string> = {
        PLANNED: "Planifiée",
        CANCELED: "Annulée",
        FINISHED: "Terminée"
    };

    return (
        <div className="rounded-lg border p-4 shadow-sm">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="font-semibold">
                        {session.activity_name}
                    </h3>

                    <p className="text-sm text-gray-600">
                        {startTime} - {endTime}
                    </p>
                </div>

                <span className={session.status === "CANCELED" ? "text-sm font-semibold text-red-700" : "text-sm"}>
                    {statusLabels[session.status] ?? session.status}
                </span>
            </div>

            <p className="mt-2 text-sm text-gray-600">
                Capacité : {session.capacity} personnes
            </p>

            {action && <div className="mt-3">{action}</div>}
        </div>
    );
};

export default SessionCard;