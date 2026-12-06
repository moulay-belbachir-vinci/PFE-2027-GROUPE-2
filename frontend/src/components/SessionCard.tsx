import type { SessionPlanning } from "../types/sessionType";

interface Props {
    session: SessionPlanning;
}

const SessionCard = ({ session }: Props) => {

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

                <span className="text-sm">
                    {statusLabels[session.status] ?? session.status}
                </span>
            </div>

            <p className="mt-2 text-sm text-gray-600">
                Capacité : {session.capacity} personnes
            </p>
        </div>
    );
};

export default SessionCard;