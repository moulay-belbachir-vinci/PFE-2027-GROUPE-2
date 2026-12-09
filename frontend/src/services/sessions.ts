import type { NewSessionPlanning, SessionPlanning } from "../types/sessionType";
import { apiFetch } from "./apiClient";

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

async function onSessionCreate(session:NewSessionPlanning, token: string) {
    try {
        const options = {
            method: "POST",
            body: JSON.stringify(session),
            headers: {
                "Content-type": "application/json",
                "Authorization": `Bearer ${token}`
            }
        }
        const response = await fetch("/api/planning",options);
        if(!response.ok){
             const errorBody = await response.text();
    console.error("Erreur API :", response.status, errorBody);
    throw new Error(errorBody);
        }
    } catch (error) {
        console.error(error);
        throw error
    }
}

/**
 * POST /api/planning : génère les séances d'UNE activité sur une période (admin uniquement).
 * Les séances déjà au planning et les jours de fermeture sont ignorés par le backend.
 * Pas admin -> `ApiError` 403 ; activité ou date invalide -> 422.
 */
async function generateSessions(request: NewSessionPlanning): Promise<void> {
    await apiFetch<null>("/planning", { method: "POST", body: JSON.stringify(request) });
}

export {getAllSessions, onSessionCreate, generateSessions}