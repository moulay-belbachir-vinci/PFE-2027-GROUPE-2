import { useOutletContext } from "react-router";
import type { Context } from "../types/context";
import PlanningList from "../components/PlanningList";

const PlanningPages = () => {
      const {sessions, activities}:Context = useOutletContext();
  return (
    <PlanningList sessions={sessions} activities={activities}/>
  )
}

export default PlanningPages