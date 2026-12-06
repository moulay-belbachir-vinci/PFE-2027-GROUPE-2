import { useOutletContext } from "react-router"
import type { Context } from "../types/context"
import ClosureCreateForm from "../components/ClosureCreateForm";


const ClosureCreatePage = () => {

    const {onClosureAdd}:Context = useOutletContext();

    return(
        <ClosureCreateForm onClosureAdd={onClosureAdd} />
    )
}

export default ClosureCreatePage