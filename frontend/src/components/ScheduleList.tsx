
import type { Schedule } from "../types/scheduleType";

interface Props {
    schedules: Schedule[];
}

const daysOfWeek = [
    "Lundi",
    "Mardi",
    "Mercredi",
    "Jeudi",
    "Vendredi",
    "Samedi",
    "Dimanche"
];

const toMinutes = (time: string): number => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
};

const ScheduleList = ({ schedules }: Props) => {

    const groupedSchedules = daysOfWeek.map((day, index) => {
        const daySchedules = schedules
            .filter(schedule => schedule.day_of_week === index + 1)
            .sort((a, b) =>
                toMinutes(a.start_time) - toMinutes(b.start_time)
            );

        return { day, schedules: daySchedules };
    }).filter(group => group.schedules.length > 0);

    if (groupedSchedules.length === 0) {
        return (
            <p className="text-center text-gray-500 py-8">
                Aucun horaire disponible.
            </p>
        );
    }

    return (
        <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-gray-600 uppercase text-xs">
                    <tr>
                        <th className="px-6 py-4 font-semibold">
                            Jour
                        </th>
                        <th className="px-6 py-4 font-semibold">
                            Horaires
                        </th>
                    </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                    {groupedSchedules.map(({ day, schedules }) => (
                        <tr key={day} className="hover:bg-gray-50 transition-colors">
                            <th className="px-6 py-5 font-semibold text-gray-800 whitespace-nowrap align-top">
                                {day}
                            </th>

                            <td className="px-6 py-4">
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
                                                className="flex items-center gap-2"
                                            >
                                                {pause > 0 && (
                                                    <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-3 py-1">
                                                        Pause {pause} min
                                                    </span>
                                                )}

                                                <span className="bg-blue-50 text-blue-700 border border-blue-100 rounded-lg px-3 py-2 font-medium whitespace-nowrap">
                                                    {schedule.start_time.slice(0, 5)}
                                                    {" – "}
                                                    {schedule.end_time.slice(0, 5)}
                                                </span>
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
