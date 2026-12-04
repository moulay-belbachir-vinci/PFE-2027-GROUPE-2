import type { Role, UserAccount } from '../types/auth'
import { apiFetch } from './apiClient'

/**
 * GET /api/users : tous les comptes (admin uniquement).
 * Pas admin -> `ApiError` avec `status === 403`.
 */
async function getUsers(): Promise<UserAccount[]> {
    return apiFetch<UserAccount[]>('/users')
}

/**
 * PATCH /api/users/:id/role : change le rôle d'un utilisateur et renvoie le compte à jour.
 * Son propre compte ou pas admin -> 403, utilisateur inconnu -> 404.
 */
async function updateUserRole(id: string, role: Role): Promise<UserAccount> {
    return apiFetch<UserAccount>(`/users/${id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
    })
}

export { getUsers, updateUserRole }
