import { useNavigate } from "react-router-dom"

import { Button, Header, ProfileMenu, type NavItem, type ProfileMenuItem } from "./kineline";
import { NotificationBell } from "./NotificationBell";
import { ROLE_LABELS, type User } from "../types/auth";

interface Props {
    /** L'utilisateur connecté (null si personne) : décide du bouton à droite */
    user: User | null;
    onLogout: () => void;
}

// TODO (closure) : fonction incomplète arrivée avec la PR #36, elle cassait le build ("'}' expected").
// function menuItems(user: User | null): NavItem[] {
//     const items: NavItem[] = [{ label: "Activités", to: "/activities" },{label: "Planning", to: "/planning"},{label: "Closure", to: "/closure"}];
//     if (!user) return items;
/** Les liens du menu : les mêmes pour tout le monde (partie vitrine du site). */
const MENU_ITEMS: NavItem[] = [
    { label: "Activités", to: "/activities" },
    { label: "Planning", to: "/planning" },
    { label: "Fermeture", to: "/closure" },
];

/** Les liens du menu profil : la partie « plateforme », selon le rôle. */
function profileItems(user: User): ProfileMenuItem[] {
    switch (user.role) {
        case "client":
            return [
                { label: "Mes séances", to: "/mes-seances" },
                { label: "Mon espace", to: "/espace" },
                { label: "Abonnements", to: "/abonnements" },
                { label: "Mes abonnements", to: "/mes-abonnements" },
            ];
        case "student":
            return [
                { label: "Espace étudiant", to: "/etudiant" },
                { label: "Clients", to: "/clients" },
            ];
        case "admin":
            return [
                { label: "Administration", to: "/admin" },
                { label: "Comptes", to: "/admin/utilisateurs" },
                { label: "Certificats médicaux", to: "/admin/certificats" },
                { label: "Clients", to: "/clients" },
                { label: "Générer le planning", to: "/planning/generate" },
                { label: "Tarifs", to: "/admin/tarifs" },
            ];
    }
}

// Le header Kineline (logo -> accueil, menu, burger sur mobile).
// À droite : « Connexion » si personne n'est connecté, sinon le bouton profil.
const Navbar = ({ user, onLogout }: Props) => {
    const navigate = useNavigate();

    const handleLogout = () => {
        onLogout();
        navigate("/");
    }

    const action = user
        ? (
            <div className="flex items-center gap-3">
                <NotificationBell userId={user.id} />
                <ProfileMenu
                    name={`${user.first_name} ${user.last_name}`}
                    subtitle={ROLE_LABELS[user.role]}
                    items={profileItems(user)}
                    onLogout={handleLogout}
                />
            </div>
        )
        : <Button size="sm" to="/login">Connexion</Button>;

    return <Header items={MENU_ITEMS} action={action} />;
}

export default Navbar
