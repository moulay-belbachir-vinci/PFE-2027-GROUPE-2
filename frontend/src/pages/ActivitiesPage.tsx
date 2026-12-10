import { useOutletContext } from "react-router";
import type { Context } from "../types/context";
import ActivityList from "../components/ActivityList";
import { Button, SectionHeading } from "../components/kineline";

const ActivitiesPages = () => {
    const { activities,user,onScheduleDelete, onScheduleAdd }: Context = useOutletContext();

    return (
        <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">

            <SectionHeading
                eyebrow="Découvrez nos cours"
                title="Nos activités"
                align="left"
                as="h1"
            >
                Retrouvez les horaires de nos différentes activités.
            </SectionHeading>
            <div className="flex justify-end">
                {user?.role == "admin"&& (
                <Button to="/schedule/create" variant="primary" arrow>
                    Ajouter un créneau
                </Button>
                )}
            </div>
            <div className="mt-10">
                <ActivityList activities={activities} user={user} onScheduleDelete={onScheduleDelete} onScheduleAdd={onScheduleAdd}/>
            </div>

        </main>
    );
};

export default ActivitiesPages;