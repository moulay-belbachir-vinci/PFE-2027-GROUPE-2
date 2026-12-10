import { useOutletContext } from "react-router";
import type { Context } from "../types/context";
import PlanningList from "../components/PlanningList";
import { SectionHeading } from "../components/kineline";

const PlanningPages = () => {
      const {sessions, activities, user}:Context = useOutletContext();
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
                />
            </div>

        </main>
  )
}

export default PlanningPages