import type { Closure } from "../types/closureType"
import { Button, Table, type TableColumn } from "./kineline"

interface Props{
    closures: Closure[]
    onClosureDelete: (closure: Closure) => void;
}
const ClosureList = ({ closures,onClosureDelete }: Props) =>{

    const columns: TableColumn<Closure>[] = [
        {
            key: "start_date",
            header: "Date de début",
            render: (closure) => closure.start_date,
        },
        {
            key: "end_date",
            header: "Date de fin",
            render: (closure) => closure.end_date,
        },
        {
            key: "reason",
            header: "Motif",
            render: (closure) => closure.reason,
        },
        {
            key: "actions",
            header: "Actions",
            render: (closure) => (
                <div className="flex items-center gap-2">
                    <Button
                        to={`/closure/edit/${closure.id}`}
                        variant="outline"
                        size="sm"
                    >
                        Modifier
                    </Button>

                    <Button
                        onClick={() => onClosureDelete(closure)}
                        variant="secondary"
                        size="sm"
                    >
                        Supprimer
                    </Button>
                </div>
            ),
        },
    ]
    return(
         <Table
            columns={columns}
            rows={closures.filter((closure) => closure.active)}
            rowKey={(closure) => closure.id}
            emptyMessage="Aucune fermeture enregistrée."
            caption="Liste des fermetures"
        />
    )
}

export default ClosureList