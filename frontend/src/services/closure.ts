import type { Closure, NewClosure } from "../types/closureType";

async function getAllClosures(): Promise<Closure[]> {
    try {
        const response = await fetch("/api/closure");
        if(!response.ok) throw new Error(`error`);

        const closures = await response.json();

        if (!closures || !Array.isArray(closures)) {
         throw new Error("Invalid data");
        }

        return closures

    } catch (error) {
        console.error(error);
        throw error;
    }
}


async function onClosureCreate(closure: NewClosure, token: string) {
    try {
        const option = {
            method: "POST",
            body: JSON.stringify(closure),
            headers: {
                "Content-type": "application/json",
                "Authorization": `Bearer ${token}`
            }
        }

        const response = await fetch("/api/closure/create",option);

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

export {onClosureCreate, getAllClosures}