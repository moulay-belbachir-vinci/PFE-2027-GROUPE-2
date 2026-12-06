import { useOutletContext } from "react-router"
import type { Context } from "../types/context"
import { SectionHeading, Button } from "../components/kineline";
import ClosureList from "../components/ClosureList";


const ClosurePage = () => {
    const {closures}:Context = useOutletContext();

    return(
         <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
            

            <SectionHeading
                title="Gestion des fermetures"
                eyebrow="Organisation du planning"
                align="left"
                as="h1"
            >
                Consultez les périodes de fermeture du centre.
            </SectionHeading>

            <div className="mb-6 flex justify-end">
        <Button to="/closure/create" variant="primary" arrow>
            Ajouter une fermeture
        </Button>
    </div>
            <section className="mt-10">
                <ClosureList closures={closures} />
            </section>

        </main>
    )
}

export default ClosurePage