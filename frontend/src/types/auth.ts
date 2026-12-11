/**
 * Rôles de Kineline, du moins au plus privilégié (même ordre que l'enum `Role` du backend).
 * L'ordre de ce tableau EST la hiérarchie : ne pas le réordonner sans le vouloir !
 */
const ROLES = ['client', 'student', 'admin'] as const

/** "client" | "student" | "admin", déduit du tableau ci-dessus. */
type Role = (typeof ROLES)[number]

/**
 * Rôles du PERSONNEL (comptes créés par un admin). Un client reste toujours client :
 * il ne fait jamais partie du personnel (même type que `StaffRole` du backend).
 */
const STAFF_ROLES = ['student', 'admin'] as const satisfies readonly Role[]

/** "student" | "admin" */
type StaffRole = (typeof STAFF_ROLES)[number]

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

/** Body de POST /api/users : un compte du personnel créé par un admin. */
interface NewStaffAccount {
    first_name: string;
    last_name: string;
    email: string;
    /** Format "AAAA-MM-JJ" */
    birth_date: string;
    password: string;
    role: StaffRole;
}

/** `true` pour un étudiant ou un admin (le personnel), `false` pour un client. */
const isStaffRole = (role: Role): role is StaffRole => role !== 'client'

/** Réponse de POST /api/auth/login. */
interface LoginResponse {
    token: string;
}

/** `true` si `role` vaut au moins `minRole` (ex. un admin a accès à tout ce qu'a un étudiant). */
const hasMinRole = (role: Role, minRole: Role): boolean =>
    ROLES.indexOf(role) >= ROLES.indexOf(minRole)

/** `true` si `role` satisfait `roles` (liste exacte) ou, à défaut, `minRole`. */
const isRoleAllowed = (role: Role, minRole: Role = 'client', roles?: readonly Role[]): boolean =>
    roles ? roles.includes(role) : hasMinRole(role, minRole)

export { ROLES, STAFF_ROLES, ROLE_LABELS, hasMinRole, isRoleAllowed, isStaffRole }
export type { Role, StaffRole, User, UserAccount, NewStaffAccount, LoginResponse }
