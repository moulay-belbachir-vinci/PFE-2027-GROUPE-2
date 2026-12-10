import { useState, type SyntheticEvent } from "react"
import type { ActivitySchedule, SchedulRequest } from "../types/scheduleType";
import { Button, SelectField, TextField } from "./kineline";
import { lastSlotOfDay, SESSION_MINUTES, toMinutes, toTime } from "../utils/scheduleTime";

interface Props {
    onScheduleAdd: (schedule: SchedulRequest) => Promise<void>;
    activities: ActivitySchedule[]
    /** Affiche un bouton « Annuler » (popup de la page Activités) */
    onCancel?: () => void
    /** Activité choisie au départ (bouton « Ajouter » d'une activité) ; sinon la première */
    defaultActivityId?: string
}

interface FieldErrors {
    start?: string
    end?: string
}

/** Les jours proposés : 1 = lundi … 6 = samedi (le centre est fermé le dimanche). */
const DAY_OPTIONS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"]
    .map((day, index) => ({ value: String(index + 1), label: day }));

/** Placement par rapport au dernier créneau du jour : "" = heures choisies à la main, sinon la pause en minutes. */
const PAUSE_OPTIONS = [
    { value: "", label: "Je choisis les heures" },
    { value: "0", label: "Juste après, sans pause" },
    ...[5, 10, 15, 30].map((minutes) => ({ value: String(minutes), label: `Après une pause de ${minutes} min` })),
];

/**
 * Formulaire d'ajout d'un créneau (UC admin) : activité, jour et plage horaire.
 * Le titre et le cadre sont donnés par la popup (Modal) de la page Activités.
 */
const ScheduleForm = ({ onScheduleAdd, activities, onCancel, defaultActivityId }: Props) => {
    // vide = « la première activité » : les activités peuvent arriver après le premier rendu
    const [activityId, setActivityId] = useState(defaultActivityId ?? "");
    const [day, setDay] = useState("1");
    const [start_time, setStart] = useState("");
    const [end_time, setEnd] = useState("");
    const [pause, setPause] = useState("");
    const [errors, setErrors] = useState<FieldErrors>({});
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const selectedActivity = activityId || activities[0]?.activity_id || "";
    const activityOptions = activities.map((activity) => ({ value: activity.activity_id, label: activity.activity_name }));

    const lastSlotOf = (activity: string, dayValue: string) =>
        lastSlotOfDay(activities.find((a) => a.activity_id === activity)?.schedules ?? [], Number(dayValue));
    const lastSlot = lastSlotOf(selectedActivity, day);

    /**
     * Place le créneau après le dernier du jour, avec `pauseValue` minutes de pause : début = fin du
     * dernier + pause, fin = début + 45 min. Sans créneau ce jour-là (ou "" : heures à la main), on
     * garde les heures saisies.
     */
    const place = (activity: string, dayValue: string, pauseValue: string) => {
        const last = lastSlotOf(activity, dayValue);
        if (pauseValue === "" || !last) {
            setPause("");
            return;
        }
        const start = toMinutes(last.end_time) + Number(pauseValue);
        if (start + SESSION_MINUTES >= 24 * 60) {
            setPause("");
            return;
        }
        setPause(pauseValue);
        setStart(toTime(start));
        setEnd(toTime(start + SESSION_MINUTES));
        setErrors({});
    };

    const validate = (): FieldErrors => {
        const errors: FieldErrors = {};
        if (!start_time) errors.start = "Choisissez une heure de début.";
        if (!end_time) errors.end = "Choisissez une heure de fin.";
        // "09:00" < "10:00" : des heures au même format se comparent comme du texte
        else if (start_time && end_time <= start_time) errors.end = "L'heure de fin doit être après l'heure de début.";
        return errors;
    }

    const handleSubmit = async (e: SyntheticEvent) => {
        e.preventDefault();
        setError("");
        const fieldErrors = validate();
        setErrors(fieldErrors);
        if (Object.keys(fieldErrors).length > 0) return;

        setSubmitting(true);
        try {
            // après un ajout réussi, App renvoie vers /activities, ce qui ferme la popup
            await onScheduleAdd({
                id_activity: selectedActivity,
                day_of_week: Number(day),
                start_time,
                end_time,
            });
        } catch (error) {
            setError(error instanceof Error && error.message ? error.message : "Ajout impossible pour le moment, réessayez plus tard.");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
            {error && (
                <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
                    {error}
                </p>
            )}

            <SelectField
                label="Activité"
                options={activityOptions}
                value={selectedActivity}
                onChange={(value) => {
                    setActivityId(value);
                    place(value, day, pause);
                }}
                disabled={submitting}
            />

            <SelectField
                label="Jour"
                options={DAY_OPTIONS}
                value={day}
                onChange={(value) => {
                    setDay(value);
                    place(selectedActivity, value, pause);
                }}
                disabled={submitting}
            />

            {lastSlot && (
                <div className="flex flex-col gap-2">
                    <SelectField
                        label="Placement"
                        options={PAUSE_OPTIONS}
                        value={pause}
                        onChange={(value) => place(selectedActivity, day, value)}
                        disabled={submitting}
                    />
                    <p className="m-0 text-sm text-kl-grey-500">
                        Dernier créneau ce jour-là : {lastSlot.start_time.slice(0, 5)} – {lastSlot.end_time.slice(0, 5)}.
                        Une séance dure {SESSION_MINUTES} min.
                    </p>
                </div>
            )}

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <TextField
                    label="Heure de début"
                    type="time"
                    value={start_time}
                    onChange={(e) => {
                        // une heure tapée à la main : on quitte le placement automatique
                        setStart(e.target.value);
                        setPause("");
                    }}
                    error={errors.start}
                    disabled={submitting}
                    required
                />
                <TextField
                    label="Heure de fin"
                    type="time"
                    value={end_time}
                    min={start_time || undefined}
                    onChange={(e) => {
                        setEnd(e.target.value);
                        setPause("");
                    }}
                    error={errors.end}
                    disabled={submitting}
                    required
                />
            </div>

            <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={submitting}>
                    {submitting ? "Ajout…" : "Ajouter le créneau"}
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

export default ScheduleForm
