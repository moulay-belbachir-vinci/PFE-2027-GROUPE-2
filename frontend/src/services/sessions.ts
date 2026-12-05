import type { SessionPlanning } from "../types/sessionType";

async function getAllSessions(): Promise<SessionPlanning[]> {
    try {
        const response = await fetch("/api/planning");
        if(!response.ok) throw new Error(`error`);

        const seances = await response.json();

        if (!seances || !Array.isArray(seances)) {
         throw new Error("Invalid data");
        }

        return seances

    } catch (error) {
        console.error(error);
        throw error;
    }
}

export {getAllSessions}