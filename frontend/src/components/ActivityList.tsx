import type { User } from "../types/auth";
import type { ActivitySchedule, SchedulRequest } from "../types/scheduleType";
import ScheduleList from "./ScheduleList";

interface Props {
    activities: ActivitySchedule[];
    user: User | null;
    onScheduleDelete: (schedule: SchedulRequest) => void;
    onScheduleAdd: (schedule: SchedulRequest) => void
}

const ActivityList = ({ activities, user,onScheduleDelete, }: Props) => {

    if (activities.length === 0) {
        return (
            <p className="py-8 text-center text-kl-grey-500">
                Aucune activité disponible.
            </p>
        );
    }

    return (
        <div className="flex flex-col gap-10">
            
            {activities.map((activity) => (
                <section key={activity.activity_id}>
                    <h2 className="mb-4 border-l-4 border-kl-lime pl-4 text-2xl font-bold text-kl-teal">
                        {activity.activity_name}
                    </h2>

                    <ScheduleList schedules={activity.schedules} user={user} onScheduleDelete={onScheduleDelete}/>
                </section>
            ))}
        </div>
    );
};

export default ActivityList;