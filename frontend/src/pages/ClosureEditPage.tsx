import { useMatch, useOutletContext } from "react-router"
import type { Context } from "../types/context"
import ClosureEditForm from "../components/ClosureEditForm";


const ClosureEditPage = () => {
    const {onClosureUpdate, closures}:Context = useOutletContext();
    const match = useMatch("/closure/edit/:id");
    const id = match?.params.id;
    if (!id) return <p>not found</p>;
    const exist = closures.find(closure => closure.id == id);
    if (!exist) return <p>not found</p>;
    return(
        <div>
            <ClosureEditForm onClosureUpdate={onClosureUpdate} closure={exist}/>
        </div>
    )
}

export default ClosureEditPage