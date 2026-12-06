import Navbar from './components/NavBar';
import { getAllActivitiesWithSchedules } from './services/activities'
import { setOnUnauthorized } from './services/apiClient';
import { getMe, login as loginRequest } from './services/auth';
import { getAllSessions, onSessionCreate } from './services/sessions';
import { clearToken, getToken, setToken } from './services/tokenStorage';
import type { User } from './types/auth';
import type { Context } from './types/context';
import type { ActivitySchedule } from "./types/scheduleType";
import { useEffect, useState } from "react";

import { Outlet, useNavigate } from "react-router-dom";
import type { NewSessionPlanning, SessionPlanning } from './types/sessionType';
import type { Closure, NewClosure } from './types/closureType';
import { getAllClosures, onClosureCreate } from './services/closure';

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
  const [user, setUser] = useState<User | null>(null);
  // s'il y a un token, on ne sait pas encore qui est connecté tant que /auth/me n'a pas répondu
  const [authLoading, setAuthLoading] = useState(() => getToken() !== null);

  const logout = () => {
    clearToken();
    setUser(null);
  }

  const login = async (email: string, password: string): Promise<User> => {
    const token = await loginRequest(email, password);
    setToken(token);
    try {
      const me = await getMe();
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
    user,
    authLoading,
    login,
    logout,
  }

  return(
    <div>
      <Navbar user={user} onLogout={logout} />
      <Outlet context={context}/>
    </div>
  )
}


export default App
