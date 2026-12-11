import { useState, type SyntheticEvent } from "react"
import type { Schedule, ScheduleUpdateRequest } from "../types/scheduleType";
import { Button, TextField } from "./kineline";

interface Props{
    onScheduleUpdate: (schedule: ScheduleUpdateRequest) => Promise<void>;
    schedule: Schedule;
    /** Affiche un bouton « Annuler » (popup de la page Activités) */
    onCancel?: () => void;
}

interface FieldErrors {
    start?: string
    end?: string
}

/** "09:00:00" (format du backend) -> "09:00" (format d'un <input type="time">) */
const toInputTime = (time: string) => time.slice(0, 5);

/**
 * Formulaire de modification d'un créneau (UC admin) : seule la plage horaire change,
 * l'activité et le jour restent ceux du créneau. Le titre et le cadre sont donnés par la popup.
 */
const ScheduleEditForm = ({onScheduleUpdate, schedule, onCancel}:Props) =>{
    const [start_time, setStart] = useState(() => toInputTime(schedule.start_time));
    const [end_time, setEnd] = useState(() => toInputTime(schedule.end_time));
    const [errors, setErrors] = useState<FieldErrors>({});
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const validate = (): FieldErrors => {
        const errors: FieldErrors = {};
        if (!start_time) errors.start = "Choisissez une heure de début.";
        if (!end_time) errors.end = "Choisissez une heure de fin.";
        // "09:00" < "10:00" : des heures au même format se comparent comme du texte
        else if (start_time && end_time <= start_time) errors.end = "L'heure de fin doit être après l'heure de début.";
        return errors;
    }

    const handleSubmit = async(e: SyntheticEvent) =>{
        e.preventDefault();
        setError("");
        const fieldErrors = validate();
        setErrors(fieldErrors);
        if (Object.keys(fieldErrors).length > 0) return;

        setSubmitting(true);
        try{
            // après une modification réussie, App renvoie vers /activities, ce qui ferme la popup
            await onScheduleUpdate({
                id: schedule.id,
                id_activity: schedule.activity_id,
                day_of_week: schedule.day_of_week,
                start_time,
                end_time,
            });
        } catch (error) {
            setError(error instanceof Error && error.message ? error.message : "Modification impossible pour le moment, réessayez plus tard.");
        } finally {
            setSubmitting(false);
        }
    }

    return(
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
            {error && (
                <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
                    {error}
                </p>
            )}

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <TextField
                    label="Heure de début"
                    type="time"
                    value={start_time}
                    onChange={(e) => setStart(e.target.value)}
                    error={errors.start}
                    disabled={submitting}
                    required
                />
                <TextField
                    label="Heure de fin"
                    type="time"
                    value={end_time}
                    min={start_time || undefined}
                    onChange={(e) => setEnd(e.target.value)}
                    error={errors.end}
                    disabled={submitting}
                    required
                />
            </div>

            <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={submitting}>
                    {submitting ? "Modification…" : "Modifier"}
                </Button>
                {onCancel && (
                    <Button variant="outline" onClick={onCancel} disabled={submitting}>
                        Annuler
                    </Button>
                )}
            </div>
        </form>
    )
}

export default ScheduleEditForm
