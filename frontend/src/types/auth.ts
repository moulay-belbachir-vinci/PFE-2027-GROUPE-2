/**
 * Rôles de Kineline, du moins au plus privilégié (même ordre que l'enum `Role` du backend).
 * L'ordre de ce tableau EST la hiérarchie : ne pas le réordonner sans le vouloir !
 */
const ROLES = ['client', 'student', 'admin'] as const

/** "client" | "student" | "admin", déduit du tableau ci-dessus. */
type Role = (typeof ROLES)[number]

/** Nom de chaque rôle tel qu'affiché à l'écran. */
const ROLE_LABELS: Record<Role, string> = {
    client: 'Client',
    student: 'Étudiant',
    admin: 'Admin',
}

/** L'utilisateur connecté, tel que renvoyé par GET /api/auth/me. */
interface User {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: Role;
}

/** Un compte tel que renvoyé par GET /api/users (admin) : l'utilisateur + sa date de naissance. */
interface UserAccount extends User {
    /** Format "AAAA-MM-JJ" */
    birth_date: string;
}

/** Réponse de POST /api/auth/login. */
interface LoginResponse {
    token: string;
}

/** `true` si `role` vaut au moins `minRole` (ex. un admin a accès à tout ce qu'a un étudiant). */
const hasMinRole = (role: Role, minRole: Role): boolean =>
    ROLES.indexOf(role) >= ROLES.indexOf(minRole)

export { ROLES, ROLE_LABELS, hasMinRole }
export type { Role, User, UserAccount, LoginResponse }
