import type { Reservation } from '../types/reservation'
import { apiFetch } from './apiClient'

/**
 * GET /api/reservations/me : les réservations de l'utilisateur connecté
 * (confirmées et annulées), avec le nom de l'activité et les horaires de la séance.
 */
async function getMyReservations(): Promise<Reservation[]> {
    return apiFetch<Reservation[]>('/reservations/me')
}

export { getMyReservations }
