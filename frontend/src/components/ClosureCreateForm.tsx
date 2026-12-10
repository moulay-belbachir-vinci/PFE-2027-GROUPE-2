import { useState, type SyntheticEvent } from "react";
import type { NewClosure } from "../types/closureType";
import { TextField, Button } from "./kineline";

interface Props{
    onClosureAdd: (closure: NewClosure) => Promise<void>;
}
const ClosureCreateForm = ({onClosureAdd}:Props) => {

        const [start_date, setStart] = useState("");
        const [end_date, setEnd] = useState("");
        const [reason, setReason] = useState("");
        
    const [error, setError] = useState<string | null>(null);
    
    
        const handleSubmit = async(e: SyntheticEvent) => {
            e.preventDefault();
            try {
            await onClosureAdd({
                start_date, end_date, reason
            })
            } catch (error) {
        if (error instanceof Error) {
            setError(error.message);
        }
         };
        }
    return(
        <main className="mx-auto flex max-w-md flex-col gap-8 px-6 py-16">
              <h1 className="text-4xl">Ajouter une fermeture</h1>
        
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
                  label="MOTIF"
                  autoComplete="text"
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
                  Créer
                </Button>
              </form>
            </main>
    )
}

export default ClosureCreateForm