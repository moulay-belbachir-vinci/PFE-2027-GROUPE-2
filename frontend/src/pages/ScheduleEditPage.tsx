import { useMatch, useOutletContext } from "react-router"
import type { Context } from "../types/context"
import ScheduleEditForm from "../components/ScheduleEditForm";

const ScheduleEditPage = () => {
    const {onScheduleUpdate,activities}:Context = useOutletContext();

    const match = useMatch("/schedule/edit/:id");
    const id = match?.params.id;
    if (!id) return <p>not found</p>;
    const exist = activities.flatMap(actvity => actvity.schedules).find(schedule => schedule.id == id);
    if (!exist) return <p>not found</p>;

    return(
        <div>
            <ScheduleEditForm onScheduleUpdate={onScheduleUpdate} schedule={exist} activity_name={activities.find((activity) => activity.activity_id == exist.activity_id)?.activity_name}/>
        </div>
    )
}

export default ScheduleEditPage