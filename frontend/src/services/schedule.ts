import type { ScheduleUpdateRequest, SchedulRequest } from "../types/scheduleType";

async function deleteSchedule(schedule: SchedulRequest, token: string) {
    try {
        const options = {
            method: "PATCH",
            body: JSON.stringify(schedule),
            headers: {
                "Content-type": "application/json",
                "Authorization": `Bearer ${token}`
            }
        }
        console.log("Envoi vers le backend :", schedule);


        const response = await fetch("/api/schedule/disable", options);

         if(!response.ok){
            const error = await response.json();
            throw new Error(error.message);
        }
    } catch (error) {
        console.error(error);
        throw error
    }
}


async function onScheduleCreate(schedule:SchedulRequest, token: string) {
    try {
        const options = {
            method: "POST",
            body: JSON.stringify(schedule),
            headers: {
                "Content-type": "application/json",
                "Authorization": `Bearer ${token}`
            }

        }

        const response = await fetch("/api/schedule/create", options)
         if(!response.ok){
            const error = await response.json();
            throw new Error(error.message);
        }
    } catch (error) {
        console.error(error);
        throw error
    }
}

async function editSchedule(schedule:ScheduleUpdateRequest, token: string) {
    try {
        const options = {
            method: "PATCH",
            body: JSON.stringify(schedule),
            headers : {
                "Content-type": "application/json",
                "Authorization": `Bearer ${token}`
            }
        }
        const response = await fetch("/api/schedule/update", options)
         if(!response.ok){
            const error = await response.json();
            throw new Error(error.message);
        }
    } catch (error) {
        console.error(error);
    throw error;
    }
    
}
export {deleteSchedule, onScheduleCreate, editSchedule}