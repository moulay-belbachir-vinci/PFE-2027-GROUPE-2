import type { Formula, FormulaInput, SingleSessionPrice } from '../types/formula'
import { apiFetch } from './apiClient'

/** GET /api/activities/:id/formulas : les formules en vente d'une activité (route publique). */
async function getActivityFormulas(activityId: string): Promise<Formula[]> {
  return apiFetch<Formula[]>(`/activities/${activityId}/formulas`)
}

/** POST /api/formulas : nouvelle formule pour une activité (admin). */
async function createFormula(activityId: string, input: FormulaInput): Promise<Formula> {
    return apiFetch<Formula>('/formulas', {
        method: 'POST',
        body: JSON.stringify({ activity_id: activityId, ...input }),
    })
}

/** PUT /api/formulas/:id : remplace description, séances, prix et durée (admin). */
async function updateFormula(id: string, input: FormulaInput): Promise<Formula> {
    return apiFetch<Formula>(`/formulas/${id}`, { method: 'PUT', body: JSON.stringify(input) })
}

/** DELETE /api/formulas/:id : retire la formule de la vente (désactivation, admin). */
async function deactivateFormula(id: string): Promise<void> {
    await apiFetch<null>(`/formulas/${id}`, { method: 'DELETE' })
}

/** GET /api/single-session-prices : le prix d'une séance à l'unité, par activité. */
async function getSingleSessionPrices(): Promise<SingleSessionPrice[]> {
    return apiFetch<SingleSessionPrice[]>('/single-session-prices')
}

/** PATCH /api/activities/:id/single-session-price (admin). */
async function updateSingleSessionPrice(activityId: string, priceCents: number): Promise<void> {
    await apiFetch<null>(`/activities/${activityId}/single-session-price`, {
        method: 'PATCH',
        body: JSON.stringify({ price_cents: priceCents }),
    })
}

export { createFormula, getActivityFormulas, deactivateFormula, getSingleSessionPrices, updateFormula, updateSingleSessionPrice }