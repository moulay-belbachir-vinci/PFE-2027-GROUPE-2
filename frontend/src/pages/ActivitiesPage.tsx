import { useOutletContext, useSearchParams } from "react-router";
import type { Context } from "../types/context";
import ActivityList from "../components/ActivityList";
import ActivityCatalog from "../components/ActivityCatalog";
import ScheduleForm from "../components/ScheduleForm";
import ScheduleEditForm from "../components/ScheduleEditForm";
import { Button, Modal, SectionHeading } from "../components/kineline";

/** Paramètre d'URL qui ouvre la popup d'ajout de créneau : /activities?creneau */
const NEW_SCHEDULE_PARAM = "creneau";
/** Paramètre d'URL qui ouvre la popup de modification d'un créneau : /activities?modifier=<id du créneau> */
const EDIT_SCHEDULE_PARAM = "modifier";

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

const ActivitiesPages = () => {
    const { activities,user,onScheduleDelete, onScheduleAdd, onScheduleUpdate }: Context = useOutletContext();
    const [searchParams, setSearchParams] = useSearchParams();

    // la popup est ouverte quand l'URL contient ?creneau (admins uniquement).
    // Après un ajout réussi, onScheduleAdd (App) renvoie vers /activities : le paramètre disparaît et la popup se ferme.
    const newScheduleOpen = user?.role === "admin" && searchParams.has(NEW_SCHEDULE_PARAM);
    const openNewSchedule = () => setSearchParams({ [NEW_SCHEDULE_PARAM]: "" });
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

    return (
        <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">

            <SectionHeading
                eyebrow="Administration"
                title="Nos activités"
                align="left"
                as="h1"
            >
                Gérez les créneaux horaires de chaque activité. Les visiteurs voient ces horaires sous forme de cartes.
            </SectionHeading>
            <div className="flex justify-end">
                <Button onClick={openNewSchedule} variant="primary" arrow>
                    Ajouter un créneau
                </Button>
            </div>
            <div className="mt-10">
                <ActivityList activities={activities} user={user} onScheduleDelete={onScheduleDelete} onScheduleAdd={onScheduleAdd}/>
            </div>

            <Modal
                open={newScheduleOpen}
                onClose={closePopup}
                title="Ajouter un créneau"
                description="Sélectionnez une activité, un jour et une plage horaire."
            >
                <ScheduleForm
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