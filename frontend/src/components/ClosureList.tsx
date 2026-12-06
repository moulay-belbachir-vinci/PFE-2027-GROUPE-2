import type { Closure } from "../types/closureType"
import { Table, type TableColumn } from "./kineline"

interface Props{
    closures: Closure[]
}
const ClosureList = ({ closures }: Props) =>{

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
    ]
    return(
         <Table
            columns={columns}
            rows={closures}
            rowKey={(closure) => closure.id}
            emptyMessage="Aucune fermeture enregistrée."
            caption="Liste des fermetures"
        />
    )
}

export default ClosureList