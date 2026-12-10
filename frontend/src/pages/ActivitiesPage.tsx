import { useOutletContext, useSearchParams } from "react-router";
import type { Context } from "../types/context";
import ActivityCatalog from "../components/ActivityCatalog";
import ScheduleForm from "../components/ScheduleForm";
import ScheduleEditForm from "../components/ScheduleEditForm";
import ScheduleAdminTable from "../components/ScheduleAdminTable";
import { Button, Modal, StatCard } from "../components/kineline";

/** Paramètre d'URL qui ouvre la popup d'ajout de créneau : /activities?creneau */
const NEW_SCHEDULE_PARAM = "creneau";
/** Paramètre d'URL qui ouvre la popup de modification d'un créneau : /activities?modifier=<id du créneau> */
const EDIT_SCHEDULE_PARAM = "modifier";

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

const ActivitiesPages = () => {
    const { activities,user,onScheduleDelete, onScheduleAdd, onScheduleUpdate }: Context = useOutletContext();
    const [searchParams, setSearchParams] = useSearchParams();

    // la popup est ouverte quand l'URL contient ?creneau (admins uniquement), ?creneau=<id d'activité> la présélectionne.
    // Après un ajout réussi, onScheduleAdd (App) renvoie vers /activities : le paramètre disparaît et la popup se ferme.
    const newScheduleOpen = user?.role === "admin" && searchParams.has(NEW_SCHEDULE_PARAM);
    const newScheduleActivity = searchParams.get(NEW_SCHEDULE_PARAM) || undefined;
    const openNewSchedule = (activityId = "") => setSearchParams({ [NEW_SCHEDULE_PARAM]: activityId });
    // ferme la popup ouverte (ajout ou modification) en retirant le paramètre de l'adresse
    const closePopup = () => setSearchParams({}, { replace: true });

    // ?modifier=<id> : on cherche le créneau dans les activités chargées. Pas trouvé (mauvais id,
    // activités pas encore chargées) -> pas de popup. Après la modification, onScheduleUpdate (App)
    // renvoie vers /activities, ce qui la ferme.
    const editedId = user?.role === "admin" ? searchParams.get(EDIT_SCHEDULE_PARAM) : null;
    const editedActivity = editedId ? activities.find((activity) => activity.schedules.some((s) => s.id === editedId)) : undefined;
    const editedSchedule = editedActivity?.schedules.find((s) => s.id === editedId);

    // visiteurs, clients et étudiants : la vitrine (cartes des cours) ; l'admin : la gestion des créneaux
    if (user?.role !== "admin") {
        return (
            <main>
                <ActivityCatalog activities={activities} />
            </main>
        );
    }

    const activeSlots = (activity: (typeof activities)[number]) => activity.schedules.filter((s) => s.active);
    const totalSlots = activities.reduce((sum, activity) => sum + activeSlots(activity).length, 0);

    return (
        <main className="flex flex-col gap-10 px-6 py-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-2">
                    <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">Administration</span>
                    <h1 className="m-0 text-4xl">Activités et créneaux</h1>
                    <p className="m-0">
                        Les créneaux servent à générer le planning. Les visiteurs voient ces horaires sous forme de cartes.
                    </p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <Button size="sm" onClick={() => openNewSchedule()}>
                        Ajouter un créneau
                    </Button>
                    <Button size="sm" variant="secondary" to="/planning?generer">
                        Générer le planning
                    </Button>
                </div>
            </div>

            <section aria-label="Chiffres clés" className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
                <StatCard tone="teal" label="Créneaux par semaine" value={totalSlots} hint={`${activities.length} activités`} />
                {activities.map((activity) => {
                    const slots = activeSlots(activity);
                    const days = new Set(slots.map((s) => s.day_of_week)).size;
                    return (
                        <StatCard
                            key={activity.activity_id}
                            label={activity.activity_name}
                            value={slots.length}
                            hint={`créneau${slots.length > 1 ? "x" : ""} sur ${days} jour${days > 1 ? "s" : ""}`}
                        />
                    );
                })}
            </section>

            {activities.map((activity) => (
                <section key={activity.activity_id} className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                        <h2 className="m-0 text-2xl">{activity.activity_name}</h2>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openNewSchedule(activity.activity_id)}
                            aria-label={`Ajouter un créneau d'${activity.activity_name}`}
                        >
                            Ajouter un créneau
                        </Button>
                    </div>
                    <ScheduleAdminTable
                        activityName={activity.activity_name}
                        schedules={activity.schedules}
                        editLink={(schedule) => `/activities?${EDIT_SCHEDULE_PARAM}=${schedule.id}`}
                        onScheduleDelete={onScheduleDelete}
                    />
                </section>
            ))}

            <Modal
                open={newScheduleOpen}
                onClose={closePopup}
                title="Ajouter un créneau"
                description="Sélectionnez une activité, un jour et une plage horaire."
            >
                <ScheduleForm
                    // key : l'activité présélectionnée est lue une seule fois, à la création du formulaire
                    key={newScheduleActivity ?? ""}
                    defaultActivityId={newScheduleActivity}
                    onScheduleAdd={onScheduleAdd}
                    activities={activities}
                    onCancel={closePopup}
                />
            </Modal>

            <Modal
                open={editedSchedule !== undefined}
                onClose={closePopup}
                title="Modifier un créneau"
                description={editedSchedule && `${editedActivity?.activity_name} - ${DAYS[editedSchedule.day_of_week - 1]}`}
            >
                {editedSchedule && (
                    // key : passer d'un créneau à un autre repart des heures du nouveau
                    <ScheduleEditForm
                        key={editedSchedule.id}
                        schedule={editedSchedule}
                        onScheduleUpdate={onScheduleUpdate}
                        onCancel={closePopup}
                    />
                )}
            </Modal>

        </main>
    );
};

export default ActivitiesPages;