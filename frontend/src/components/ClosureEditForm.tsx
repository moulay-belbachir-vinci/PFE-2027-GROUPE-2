import { useState, type SyntheticEvent } from "react"
import { useNavigate } from "react-router-dom";

import { Button, TextField } from "./kineline";
import type { Closure, ClosureUpdateRequest } from "../types/closureType";

interface Props{
    onClosureUpdate: (closure: ClosureUpdateRequest) => Promise<void>;
    closure: Closure
}

const ClosureEditForm = ({onClosureUpdate, closure}:Props) =>{
    const [start_date, setStart] = useState(closure.start_date);
    const [end_date, setEnd] = useState(closure.end_date);
    const [reason, setReason] = useState(closure.reason);
    const [error, setError] = useState<string | null>(null);



    const  handleSubmit = async(e: SyntheticEvent) =>{
        e.preventDefault();
        try {
        await onClosureUpdate({
            id: closure.id,
            start_date: start_date,
            end_date: end_date,
            reason: reason
        });
        } catch (error) {
        if (error instanceof Error) {
            setError(error.message);
        }
         };
    }
    return(

          <main className="mx-auto flex max-w-md flex-col gap-8 px-6 py-16">
                      <h1 className="text-4xl">Modifier un créneau</h1>

                      
                            
                      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
                        
                
                        <TextField
                          label="Date de début"
                          type="date"
                          value={start_date}
                          onChange={(e) => setStart(e.target.value)}
                          required
                        />
                        <TextField
                          label="Date de fin"
                          type="date"
                          value={end_date}
                          onChange={(e) => setEnd(e.target.value)}
                          required
                        />
                        <TextField
                          label="reason"
                          type="text"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          required
                        />
                         {error && (
                    <p className="text-sm text-red-600">
                        {error}
                    </p>
                )}
                        <Button type="submit">
                          Modifier
                        </Button>
                      </form>
                    </main>
        
    )
}

export default ClosureEditForm