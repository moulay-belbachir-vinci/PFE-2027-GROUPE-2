import type { ActivitySchedule } from "../types/scheduleType";
import ScheduleList from "./ScheduleList";

interface Props {
    activities: ActivitySchedule[];
}

const ActivityList = ({ activities }: Props) => {
    return (
        
        <div>
            {activities.map((activity) => (
                <div key={activity.activity_id}>
                    <h2>{activity.activity_name}</h2>
                    <ScheduleList schedules={activity.schedules}/>
                </div>
            ))}
        </div>
    );
};

export default ActivityList;