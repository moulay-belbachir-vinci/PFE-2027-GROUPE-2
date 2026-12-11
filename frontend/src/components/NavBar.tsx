import { useNavigate } from "react-router-dom"

import { Button, Header, ProfileMenu, type NavItem, type ProfileMenuItem } from "./kineline";
import { NotificationBell } from "./NotificationBell";
import { ROLE_LABELS, type User } from "../types/auth";

interface Props {
    /** L'utilisateur connecté (null si personne) : décide du bouton à droite */
    user: User | null;
    onLogout: () => void;
}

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
                { label: "Reporter un abonnement", to: "/report-abonnement" },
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
                { label: "Reports d'abonnements", to: "/admin/reports" },
                { label: "Clients", to: "/clients" },
                { label: "Générer le planning", to: "/planning?generer" },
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
                    // le haut du menu (nom + rôle) mène au profil : infos du compte, mot de passe
                    profileTo="/profil"
                    items={profileItems(user)}
                    onLogout={handleLogout}
                />
            </div>
        )
        : <Button size="sm" to="/login">Connexion</Button>;

    return <Header items={MENU_ITEMS} action={action} />;
}

export default Navbar
