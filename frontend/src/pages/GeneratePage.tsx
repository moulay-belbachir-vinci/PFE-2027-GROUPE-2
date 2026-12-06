import { useOutletContext } from "react-router"
import type { Context } from "../types/context"
import GenerateSessions from "../components/GenerateSessions";

const GeneratePage = () => {
    const {onPlanningSessionAdd,user,activities}:Context = useOutletContext();
    return(
        <div>
        {user?.role == "admin"&&(
            <GenerateSessions onPlanningSessionAdd={onPlanningSessionAdd} activities={activities}/>
        )}
        

        </div>
    )
}

export default GeneratePage