import type { Subscription } from '../types/subscription'
import type { Formula } from '../types/formula'
import { apiFetch } from './apiClient'

/**
 * GET /api/subscriptions/me : les abonnements de l'utilisateur connecté
 * (actifs, en attente et terminés), du plus récent au plus ancien.
 */
async function getMySubscriptions(): Promise<Subscription[]> {
    return apiFetch<Subscription[]>('/subscriptions/me')
}

async function getFormulas(activityId: string): Promise<Formula[]> {
    return apiFetch<Formula[]>(`/activities/${activityId}/formulas`)
}

async function startCheckout(formulaId: string): Promise<string> {
    const { url } = await apiFetch<{ url: string}>('/subscriptions/checkout', {
        method: 'POST',
        body: JSON.stringify({ formula_id: formulaId }),
    })
    return url
}

async function getUserSubscriptions(userId: string): Promise<Subscription[]> {
    return apiFetch<Subscription[]>(`/users/${userId}/subscriptions`)
}

async function sellAtDesk(userId: string, formulaId: string): Promise<Subscription> {
    return apiFetch<Subscription>('/subscriptions/desk', {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, formula_id: formulaId }),
    })
}

async function extendSubscription(subscriptionId: string, days: number): Promise<Subscription> {
    return apiFetch<Subscription>(`/subscriptions/${subscriptionId}/extend`, {
        method: 'PATCH',
        body: JSON.stringify({ days }),
    })
}

export { extendSubscription, getFormulas, getMySubscriptions, getUserSubscriptions, sellAtDesk, startCheckout }