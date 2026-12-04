import type { NewStaffAccount, Role, StaffRole, UserAccount } from '../types/auth'
import { apiFetch } from './apiClient'

/**
 * GET /api/users : les comptes (admin uniquement), filtrés par rôle.
 * - `roles` absent -> le personnel (étudiants et admins), choix par défaut du backend ;
 * - `roles` donné -> ces rôles-là (`[]` -> aucun compte).
 * Pas admin -> `ApiError` avec `status === 403`.
 */
async function getUsers(roles?: readonly Role[]): Promise<UserAccount[]> {
    // les rôles ne contiennent que des lettres : pas besoin d'encoder l'URL
    const query = roles === undefined ? '' : `?roles=${roles.join(',')}`
    return apiFetch<UserAccount[]>(`/users${query}`)
}

/**
 * GET /api/clients : les clients (étudiant minimum).
 * Client -> `ApiError` avec `status === 403`.
 */
async function getClients(): Promise<UserAccount[]> {
    return apiFetch<UserAccount[]>('/clients')
}

/**
 * POST /api/users : crée un compte étudiant ou admin (admin uniquement) et le renvoie.
 * Champ invalide -> 422 (message lisible dans `ApiError.message`), email déjà utilisé -> 409.
 */
async function createStaff(account: NewStaffAccount): Promise<UserAccount> {
    return apiFetch<UserAccount>('/users', {
        method: 'POST',
        body: JSON.stringify(account),
    })
}

/**
 * PATCH /api/users/:id/role : fait passer un membre du personnel d'étudiant à admin ou inversement.
 * Son propre compte ou pas admin -> 403, client ou compte inconnu -> 404.
 */
async function updateStaffRole(id: string, role: StaffRole): Promise<UserAccount> {
    return apiFetch<UserAccount>(`/users/${id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
    })
}

export { getUsers, getClients, createStaff, updateStaffRole }
