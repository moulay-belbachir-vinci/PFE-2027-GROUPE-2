import { useNavigate } from "react-router-dom"

import { Button, Header, type NavItem } from "./kineline";
import { NotificationBell } from "./NotificationBell";
import type { User } from "../types/auth";

interface Props {
    /** L'utilisateur connecté (null si personne) : décide des liens affichés */
    user: User | null;
    onLogout: () => void;
}

/** Les liens du menu : un seul espace par rôle (client, étudiant ou administration), + les clients pour le personnel. */
function menuItems(user: User | null): NavItem[] {
    const items: NavItem[] = [{ label: "Activités", to: "/activities" },{label: "Planning", to: "/planning"}];
    if (!user) return items;

    if (user.role === "client") items.push({ label: "Mon espace", to: "/espace" });
    if (user.role !== "client") items.push({ label: "Clients", to: "/clients" });
    if (user.role === "student") items.push({ label: "Espace étudiant", to: "/etudiant" });
    if (user.role === "admin") items.push({ label: "Administration", to: "/admin" });
    return items;
}

// Le header Kineline (logo -> accueil, menu, burger sur mobile) avec le bouton de connexion à droite
const Navbar = ({ user, onLogout }: Props) => {
    const navigate = useNavigate();

    const handleLogout = () => {
        onLogout();
        navigate("/login");
    }

    const action = user
        ? (
            <div className="flex items-center gap-3">
                <NotificationBell userId={user.id} />
                <Button size="sm" variant="outline" onClick={handleLogout}>Déconnexion</Button>
            </div>
        )
        : <Button size="sm" to="/login">Connexion</Button>;

    return <Header items={menuItems(user)} action={action} />;
}

export default Navbar
