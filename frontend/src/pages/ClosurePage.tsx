import { useOutletContext, useSearchParams } from "react-router"
import type { Context } from "../types/context"
import { SectionHeading, Button, Modal } from "../components/kineline";
import ClosureList from "../components/ClosureList";
import ClosureCreateForm from "../components/ClosureCreateForm";

/** Paramètre d'URL qui ouvre la popup d'ajout de fermeture : /closure?fermeture */
const NEW_CLOSURE_PARAM = "fermeture";


const ClosurePage = () => {
    const {closures, user, onClosureDelete, onClosureAdd}:Context = useOutletContext();
    const [searchParams, setSearchParams] = useSearchParams();

    // la popup est ouverte quand l'URL contient ?fermeture (admins uniquement).
    // Après un ajout réussi, onClosureAdd (App) renvoie vers /closure : le paramètre disparaît et la popup se ferme.
    const newClosureOpen = user?.role === "admin" && searchParams.has(NEW_CLOSURE_PARAM);
    const openNewClosure = () => setSearchParams({ [NEW_CLOSURE_PARAM]: "" });
    const closeNewClosure = () => setSearchParams({}, { replace: true });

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
                {user?.role == "admin"&& (
        <Button onClick={openNewClosure} variant="primary" arrow>
            Ajouter une fermeture
        </Button>
        )}
    </div>
            <section className="mt-10">
                <ClosureList closures={closures} onClosureDelete={onClosureDelete}/>
            </section>

            <Modal
                open={newClosureOpen}
                onClose={closeNewClosure}
                title="Ajouter une fermeture"
                description="Les séances prévues pendant cette période seront annulées."
                className="max-w-md"
            >
                <ClosureCreateForm onClosureAdd={onClosureAdd} onCancel={closeNewClosure} />
            </Modal>

        </main>
    )
}

export default ClosurePage