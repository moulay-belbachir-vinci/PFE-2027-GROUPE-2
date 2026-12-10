import { useOutletContext } from "react-router"
import ScheduleForm from "../components/ScheduleForm"
import type { Context } from "../types/context"


const ScheduleCreatePage = () => {
    const {onScheduleAdd, activities}:Context = useOutletContext()
    return(
            <div>
                <ScheduleForm onScheduleAdd={onScheduleAdd} activities={activities}/>
            </div>
    )
}

export default ScheduleCreatePage