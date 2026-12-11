import Navbar from './components/NavBar';
import { getAllActivitiesWithSchedules } from './services/activities'
import { setOnUnauthorized } from './services/apiClient';
import { getMe, login as loginRequest } from './services/auth';
import { getAllSessions, onSessionCreate } from './services/sessions';
import { clearToken, getToken, setToken } from './services/tokenStorage';
import type { User } from './types/auth';
import type { Context } from './types/context';
import type { ActivitySchedule, ScheduleUpdateRequest, SchedulRequest } from "./types/scheduleType";
import { useEffect, useState } from "react";

import { Outlet, useLocation, useNavigate } from "react-router-dom";
import type { NewSessionPlanning, SessionPlanning } from './types/sessionType';
import type { Closure, ClosureUpdateRequest, NewClosure } from './types/closureType';
import { deleteClosure, editClosure, getAllClosures, onClosureCreate } from './services/closure';
import { deleteSchedule, editSchedule, onScheduleCreate } from './services/schedule';

// Un seul <BrowserRouter> dans toute l'application : toutes les routes sont déclarées ici
const App = () => {
    const [activities, setActivities] = useState<ActivitySchedule[]>([]);
    const [sessions, setSessions] = useState<SessionPlanning[]>([]);
    const [closures, setClosures] = useState<Closure[]>([]);

     const InitPlanningSessions = async() => {
    try {
      const sessions = await getAllSessions();
      setSessions(sessions);
    } catch (error) {
      console.error(error);
    }
  }
    const InitActivities = async() => {
    try {
      const activities = await getAllActivitiesWithSchedules();
      setActivities(activities);
    } catch (error) {
      console.error(error);
    }
  }
  const InitClosures = async() => {
    try {
      const closures = await getAllClosures();
      setClosures(closures);
    } catch (error) {
      console.error(error);
    }
  }

 

   useEffect(() => {
        InitActivities();
        InitPlanningSessions();
    }, []);

  // ---------- Session ----------
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [loggedOutFromPath, setLoggedOutFromPath] = useState<string | null>(null);
  // s'il y a un token, on ne sait pas encore qui est connecté tant que /auth/me n'a pas répondu
  const [authLoading, setAuthLoading] = useState(() => getToken() !== null);

  const logout = () => {
    clearToken();
    setUser(null);
    setLoggedOutFromPath(location.pathname);
    navigate('/', { replace: true });
  }

  const login = async (email: string, password: string): Promise<User> => {
    const token = await loginRequest(email, password);
    setToken(token);
    try {
      const me = await getMe();
      setLoggedOutFromPath(null);
      setUser(me);
      return me;
    } catch (error) {
      clearToken();
      throw error;
    }
  }

   const onPlanningSessionAdd = async(session:NewSessionPlanning) => {
    try {
      const token = getToken();
      if(token == null) return;
      await onSessionCreate(session,token);
      await InitPlanningSessions();
      navigate("/planning")
    } catch (error) {
      console.error(error);
      throw error;
    }
  }

  const onClosureAdd = async(closure:NewClosure) => {
    try {
      const token = getToken();
      if(token == null) return;
      await onClosureCreate(closure,token);
      await InitPlanningSessions();
      await InitClosures();
      navigate("/closure")
    } catch (error) {
       console.error(error);
       throw error;
    }
  }
  const onClosureDelete = async(closure:Closure) => {
    try {
       console.log("App.tsx - Suppression demandée :", closure);
      const token = getToken();
      if(token == null) return;
      await deleteClosure(closure,token);
      console.log("Suppression réussie");
      await InitClosures();
    } catch (error) {
       console.error(error);
       throw error;
    }
  }
  const onClosureUpdate = async(closure:ClosureUpdateRequest) => {
    try {
      const token = getToken();
      if(token == null) return;
      await editClosure(closure,token);
      await InitClosures();
      await InitPlanningSessions();
      navigate(`/closure`);
    } catch (error) {
       console.error(error);
       throw error;
    }
  }


  
  const onScheduleAdd = async(schedule: SchedulRequest) => {
    try {
      const token = getToken();
      if(token == null) return;
      await onScheduleCreate(schedule,token);
      await InitActivities();
      navigate("/activities")
    } catch (error) {
       console.error(error);
       throw error;
    }
  }
  const onScheduleDelete = async(schedule:SchedulRequest) => {
    try {
       console.log("App.tsx - Suppression demandée :", schedule);
      const token = getToken();
      if(token == null) return;
      await deleteSchedule(schedule,token);
      console.log("Suppression réussie");
      await InitActivities();
    } catch (error) {
       console.error(error);
       throw error;
    }
  }
  const onScheduleUpdate = async(schedule:ScheduleUpdateRequest) => {
    try {
      const token = getToken();
      if(token == null) return;
      await editSchedule(schedule,token);
      await InitActivities();
      navigate("/activities")
    } catch (error) {
       console.error(error);
       throw error;
    }
  }

  // Au démarrage : recharge la session à partir du token gardé dans le localStorage
  const initSession = async () => {
    if (!getToken()) return;
    try {
      const me = await getMe();
      setUser(me);
    } catch {
      clearToken();
    } finally {
      setAuthLoading(false);
    }
  }

  useEffect(() => {
    initSession();
    InitActivities();
    InitClosures();
  }, []);

  useEffect(() => {
    // token expiré ou invalide sur n'importe quelle requête : déconnexion + page de connexion
    setOnUnauthorized(() => {
      clearToken();
      setUser(null);
      navigate('/login');
    });
    return () => setOnUnauthorized(null);
  }, [navigate]);

  const context:Context = {
    activities,
    sessions,
    closures,
    onPlanningSessionAdd,
    onClosureAdd,
    onClosureDelete,
    onClosureUpdate,
    onScheduleDelete,
    onScheduleAdd,
    onScheduleUpdate,
    refreshSessions: InitPlanningSessions,
    user,
    authLoading,
    login,
    logout,
  }

  // Évite qu'un <ProtectedRoute> ne capture l'ancienne URL vers /login pendant la transition vers / après déconnexion.
  const leavingAfterLogout =
    !user && loggedOutFromPath !== null && loggedOutFromPath !== '/' && location.pathname === loggedOutFromPath;

  return(
    <div>
      <Navbar user={user} onLogout={logout} />
      {leavingAfterLogout ? null : <Outlet context={context}/>}
    </div>
  )
}


export default App
