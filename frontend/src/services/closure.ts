import type { Closure, ClosureUpdateRequest, NewClosure } from "../types/closureType";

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
            const error = await response.json();
            throw new Error(error.message);
        }
    } catch (error) {
        console.error(error);
        throw error
    }
}


async function deleteClosure(closure: Closure, token: string) {
    try {
        const options = {
            method: "PATCH",
            body: JSON.stringify(closure),
            headers: {
                "Content-type": "application/json",
                "Authorization": `Bearer ${token}`
            }
        }
        console.log("Envoi vers le backend :", closure);


        const response = await fetch("/api/closure/disable", options);

        if(!response.ok){
            const error = await response.json();
            throw new Error(error.message);
        }
    } catch (error) {
        console.error(error);
        throw error
    }
}

async function editClosure(closure:ClosureUpdateRequest, token: string) {
    try {
        const options = {
            method: "PATCH",
            body: JSON.stringify(closure),
            headers : {
                "Content-type": "application/json",
                "Authorization": `Bearer ${token}`
            }
        }
        console.log("EDIT CLOSURE : requête envoyée", closure);

const response = await fetch("/api/closure/update", options);

console.log("EDIT CLOSURE : réponse reçue", response.status);
        if(!response.ok){
            const error = await response.json();
            throw new Error(error.message);
        }
    } catch (error) {
        console.error(error);
    throw error;
    }
    
}
export {onClosureCreate, getAllClosures, editClosure, deleteClosure}