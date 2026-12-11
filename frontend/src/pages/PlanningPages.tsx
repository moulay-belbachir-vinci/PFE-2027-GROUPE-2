import { useOutletContext, useSearchParams } from "react-router";
import type { Context } from "../types/context";
import PlanningList from "../components/PlanningList";
import GenerateSessions from "../components/GenerateSessions";
import { Modal, SectionHeading } from "../components/kineline";

/** Paramètre d'URL qui ouvre la popup de génération : /planning?generer (liens du menu et du tableau de bord) */
const GENERATE_PARAM = "generer";

const PlanningPages = () => {
      const {sessions, activities, user, refreshSessions}:Context = useOutletContext();
      const [searchParams, setSearchParams] = useSearchParams();

      // la popup est ouverte quand l'URL contient ?generer (admins uniquement)
      const generateOpen = user?.role === "admin" && searchParams.has(GENERATE_PARAM);
      const openGenerate = () => setSearchParams({ [GENERATE_PARAM]: "" });
      const closeGenerate = () => setSearchParams({}, { replace: true });

  return (
     <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">

            <SectionHeading
                eyebrow="Organisation des cours"
                title="Planning des séances"
                align="left"
                as="h1"
            >
                Consultez les séances programmées et retrouvez facilement
                les cours selon leur activité.
            </SectionHeading>

            <div className="mt-10">
                <PlanningList
                    sessions={sessions}
                    activities={activities}
                    user={user}
                    onGenerate={openGenerate}
                />
            </div>

            <Modal
                open={generateOpen}
                onClose={closeGenerate}
                title="Générer le planning"
                description="Crée les séances des activités choisies à partir de leurs créneaux horaires. Les séances déjà au planning ne sont pas recréées : on peut relancer une période sans doublon."
            >
                <GenerateSessions
                    activities={activities}
                    sessions={sessions}
                    onGenerated={refreshSessions}
                    onCancel={closeGenerate}
                />
            </Modal>

        </main>
  )
}

export default PlanningPages
