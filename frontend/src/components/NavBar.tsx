import { useNavigate } from "react-router-dom"
import type { User } from "../types/auth";

interface Props {
    /** L'utilisateur connecté (null si personne) : décide des liens affichés */
    user: User | null;
    onLogout: () => void;
}

const Navbar = ({ user, onLogout }: Props) =>{
    const navigate = useNavigate();

    const handleLogout = () => {
        onLogout();
        navigate("/login");
    }

        return(
            <nav>
            <button onClick={() => navigate("/home")}>Home</button>
            <button onClick={() => navigate("/activities")}>Activite</button>

            {/* Espace client pour tout utilisateur connecté, + l'espace étudiant ou admin selon le rôle */}
            {user && <button onClick={() => navigate("/espace")}>Mon espace</button>}
            {user?.role === "student" && <button onClick={() => navigate("/etudiant")}>Espace étudiant</button>}
            {user?.role === "admin" && <button onClick={() => navigate("/admin")}>Administration</button>}

            {user
                ? <button onClick={handleLogout}>Déconnexion</button>
                : <button onClick={() => navigate("/login")}>Connexion</button>}
            </nav>
        )

}
export default Navbar
