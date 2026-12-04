import Navbar from './components/NavBar';
import { getAllActivitiesWithSchedules } from './services/activities'
import type { Context } from './types/context';
import type { ActivitySchedule, Schedule} from "./types/scheduleType";
import { useEffect, useState } from "react";

import { Outlet } from "react-router-dom";

// Un seul <BrowserRouter> dans toute l'application : toutes les routes sont déclarées ici
const App = () => {
    const [activities, setActivities] = useState<ActivitySchedule[]>([]);
    const InitActivities = async() => {
    try {
      const activities = await getAllActivitiesWithSchedules();
      setActivities(activities);
    } catch (error) {
      console.error(error);
    }
  }

   useEffect(() => {
        InitActivities();
    }, []);

  const context:Context = {
    activities
  }

  return(
    <div>
      <Navbar />
      <Outlet context={context}/>
    </div>
  )
}


export default App
