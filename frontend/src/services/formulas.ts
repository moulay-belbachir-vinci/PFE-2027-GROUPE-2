import type { Formula } from '../types/formula'
import { apiFetch } from './apiClient'

/** GET /api/activities/:id/formulas : les formules en vente d'une activité (route publique). */
function getActivityFormulas(activityId: string): Promise<Formula[]> {
  return apiFetch<Formula[]>(`/activities/${activityId}/formulas`)
}

export { getActivityFormulas }
