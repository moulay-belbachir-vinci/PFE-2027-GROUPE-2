import type { ActivitySchedule } from "./scheduleType";
import type { User } from "./auth";
import type { NewSessionPlanning, SessionPlanning } from "./sessionType";
import type { Closure, NewClosure } from "./closureType";

interface Context {
    activities: ActivitySchedule[];
    sessions: SessionPlanning[];
    closures: Closure[]
    onPlanningSessionAdd: (session: NewSessionPlanning) => Promise<void>;
    onClosureAdd: (closure: NewClosure) => Promise<void>;

    /** L'utilisateur connecté, ou `null` si personne ne l'est. */
    user: User | null;
    /** `true` tant que la session est rechargée via /auth/me au démarrage. */
    authLoading: boolean;
    /** Connecte l'utilisateur et renvoie son profil. Rejette une `ApiError` 401 si identifiants incorrects. */
    login: (email: string, password: string) => Promise<User>;
    /** Oublie le token et l'utilisateur. */
    logout: () => void;
}

export type { Context };
