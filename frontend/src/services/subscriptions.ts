import type { Subscription } from '../types/subscription'
import { apiFetch } from './apiClient'

/**
 * GET /api/subscriptions/me : les abonnements de l'utilisateur connecté
 * (actifs, en attente et terminés), du plus récent au plus ancien.
 */
async function getMySubscriptions(): Promise<Subscription[]> {
    return apiFetch<Subscription[]>('/subscriptions/me')
}

export { getMySubscriptions }
