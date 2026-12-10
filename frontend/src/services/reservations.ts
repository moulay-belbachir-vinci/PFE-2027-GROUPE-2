import type { CanceledSession, Participant, Reservation } from '../types/reservation'
import { apiFetch } from './apiClient'
import { triggerNotificationsRefresh } from './notifications'

/**
 * GET /api/reservations/me : les réservations de l'utilisateur connecté
 * (confirmées et annulées), avec le nom de l'activité et les horaires de la séance.
 */
async function getMyReservations(): Promise<Reservation[]> {
    return apiFetch<Reservation[]>('/reservations/me')
}

/**
 * POST /api/reservations : l'utilisateur connecté réserve une séance pour lui-même.
 * `withSubscription` : true = avec un crédit d'abonnement, false = à l'unité.
 * Règle refusée (séance complète, déjà commencée, déjà réservée…) -> 400 avec la raison
 * dans `ApiError.message` ; séance inconnue -> 404.
 */
async function createReservation(sessionId: string, withSubscription: boolean): Promise<Reservation> {
    const reservation = await apiFetch<Reservation>('/reservations', {
        method: 'POST',
        body: JSON.stringify({ session_id: sessionId, with_subscription: withSubscription }),
    })
    triggerNotificationsRefresh()
    return reservation
}

/**
 * DELETE /api/reservations/:id : annule une réservation et la renvoie avec son nouveau statut.
 * - le client annule la sienne : délai dépassé -> 400 ;
 * - l'admin retire un client d'une séance : pas de délai.
 * Réservation d'un autre (sans être admin) -> 403, inconnue -> 404.
 */
async function cancelReservation(id: string): Promise<Reservation> {
    return apiFetch<Reservation>(`/reservations/${id}`, { method: 'DELETE' })
}

/**
 * GET /api/reservations/session/:session_id : les inscrits d'une séance (admin uniquement).
 * Pas admin -> 403, séance inconnue -> 404.
 */
async function getSessionParticipants(sessionId: string): Promise<Participant[]> {
    return apiFetch<Participant[]>(`/reservations/session/${sessionId}`)
}

/**
 * POST /api/reservations/admin : l'admin inscrit un client à une séance.
 * Règle refusée (séance complète, client déjà inscrit…) -> 400 avec la raison
 * dans `ApiError.message` ; pas admin -> 403 ; client ou séance inconnus -> 404.
 */
async function createReservationAsAdmin(userId: string, sessionId: string, withSubscription: boolean): Promise<Reservation> {
    return apiFetch<Reservation>('/reservations/admin', {
        method: 'POST',
        body: JSON.stringify({ user_id: userId, session_id: sessionId, with_subscription: withSubscription }),
    })
}

/**
 * DELETE /api/reservations/session/:session_id : l'admin annule une séance et toutes ses réservations.
 * Séance déjà annulée -> 400, pas admin -> 403, séance inconnue -> 404.
 */
async function cancelSession(sessionId: string): Promise<CanceledSession> {
    return apiFetch<CanceledSession>(`/reservations/session/${sessionId}`, { method: 'DELETE' })
}

/** POST /api/sessions/:id/checkout : paiement d'une séance à l'unité ; la réservation est créée après le paiement. */
async function startSessionCheckout(sessionId: string): Promise<string> {
    const { url } = await apiFetch<{ url: string }>(`/sessions/${sessionId}/checkout`, { method: 'POST' })
    return url
}

/** POST /api/reservations/:id/cash-payment : l'accueil encaisse une séance à l'unité en espèces (étudiant minimum). */
async function payReservationCash(reservationId: string): Promise<{ amount_cents: number }> {
    return apiFetch<{ amount_cents: number }>(`/reservations/${reservationId}/cash-payment`, { method: 'POST' })
}

export {
    getMyReservations,
    createReservation,
    cancelReservation,
    getSessionParticipants,
    createReservationAsAdmin,
    cancelSession,
    startSessionCheckout,
    payReservationCash
}
