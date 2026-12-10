import { useState } from "react";
import type { Schedule, SchedulRequest } from "../types/scheduleType";
import type { User } from "../types/auth";
import { useNavigate } from "react-router";

interface Props {
    schedules: Schedule[];
    user: User | null;
    onScheduleDelete: (schedule: SchedulRequest) => void;
}

const daysOfWeek = [
    "Lundi", "Mardi", "Mercredi", "Jeudi",
    "Vendredi", "Samedi", "Dimanche"
];

const toMinutes = (time: string): number => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
};

const ScheduleList = ({ schedules, user, onScheduleDelete }: Props) => {

    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    const navigate = useNavigate();

    const groupedSchedules = daysOfWeek.map((day, index) => {
        const daySchedules = schedules
            .filter(schedule => schedule.day_of_week === index + 1 && schedule.active)
            .sort((a, b) =>
                toMinutes(a.start_time) - toMinutes(b.start_time)
            );

        return { day, schedules: daySchedules };
    }).filter(group => group.schedules.length > 0);

    if (groupedSchedules.length === 0) {
        return (
            <p className="py-6 text-center text-kl-grey-500">
                Aucun horaire disponible.
            </p>
        );
    }

    return (
        <div className="overflow-hidden rounded-xl border border-kl-grey-200">
            <table className="w-full border-collapse text-left">
                <thead className="bg-kl-teal text-[13px] tracking-wide text-white uppercase">
                    <tr>
                        <th className="px-4 py-3 font-bold w-32">Jour</th>
                        <th className="px-4 py-3 font-bold">Horaires</th>
                    </tr>
                </thead>

                <tbody>
                    {groupedSchedules.map(({ day, schedules }) => (
                        <tr
                            key={day}
                            className="border-b border-kl-grey-200 odd:bg-white even:bg-kl-grey-100 last:border-b-0"
                        >
                            <th className="px-4 py-4 font-semibold text-kl-grey-900 align-top">
                                {day}
                            </th>

                            <td className="px-4 py-3">
                                <div className="flex flex-wrap gap-2 items-center">
                                    {schedules.map((schedule, index) => {
                                        const previous = schedules[index - 1];

                                        const pause = previous
                                            ? toMinutes(schedule.start_time) -
                                              toMinutes(previous.end_time)
                                            : 0;

                                        return (
                                            <div
                                                key={schedule.id}
                                                className="flex flex-wrap items-center gap-2"
                                            >
                                                {pause <= 15 && pause != 0 &&(
                                                    <span className="text-xs font-medium text-kl-teal bg-kl-lime rounded-full px-3 py-1">
                                                        Pause {pause} min
                                                    </span>
                                                )}

                                                <div className="relative flex items-center gap-1 rounded-lg border border-kl-teal/10 bg-kl-sand pl-3 pr-1 py-1">
                                                    <span className="text-sm font-semibold text-kl-teal whitespace-nowrap">
                                                        {schedule.start_time.slice(0, 5)}
                                                        {" – "}
                                                        {schedule.end_time.slice(0, 5)}
                                                    </span>

                                                    {user?.role == "admin"&& (
                                                        <button
                                                        type="button"
                                                        onClick={() =>
                                                            setOpenMenuId(
                                                                openMenuId === schedule.id
                                                                    ? null
                                                                    : schedule.id
                                                            )
                                                        }
                                                        className="rounded-md p-1.5 text-kl-teal hover:bg-kl-teal/10 transition-colors"
                                                        aria-label="Actions du créneau"
                                                        aria-expanded={openMenuId === schedule.id}
                                                    >
                                                        ⋮
                                                    </button>
                                                    )}

                                                    

                                                    {openMenuId === schedule.id && (
                                                        <div className="absolute right-0 top-full z-20 mt-1 w-36 rounded-lg border border-kl-grey-200 bg-white py-1 shadow-lg">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setOpenMenuId(null);
                                                                    navigate(`/activities?modifier=${schedule.id}`)
                                                                }}
                                                                className="flex w-full items-center px-3 py-2 text-sm text-kl-grey-900 hover:bg-kl-grey-100"
                                                            >
                                                                Modifier
                                                            </button>

                                                             <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setOpenMenuId(null);
                                                                        onScheduleDelete({
                                                                            id_activity: schedule.activity_id,
                                                                            day_of_week: schedule.day_of_week,
                                                                            start_time: schedule.start_time,
                                                                            end_time: schedule.end_time
                                                                        });
                                                                    }}
                                                                    className="flex w-full items-center px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                                                                >
                                                                    Supprimer
                                                                </button>
                                                                
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default ScheduleList;