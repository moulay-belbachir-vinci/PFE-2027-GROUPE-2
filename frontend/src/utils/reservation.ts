import { ApiError } from '../services/apiClient'
import type { Subscription } from '../types/subscription'

/** "2026-12-10T18:30:00" -> "jeudi 10 décembre" */
export const formatDay = (date: string | Date) =>
  new Date(date).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' })

/** "2026-12-10T18:30:00" -> "18:30" */
export const formatTime = (date: string | Date) =>
  new Date(date).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' })

/**
 * Heure limite pour annuler une réservation (mêmes règles que `cancel_deadline` du backend) :
 * - séance du matin (avant 12h)        -> la veille à 20h
 * - séance de l'après-midi ou du soir  -> le jour même à 12h
 *
 * cancelDeadline('2026-12-10T09:45:00') // le 9 décembre à 20h
 * cancelDeadline('2026-12-10T18:30:00') // le 10 décembre à 12h
 */
export function cancelDeadline(startDatetime: string): Date {
  const deadline = new Date(startDatetime)
  if (deadline.getHours() < 12) {
    deadline.setDate(deadline.getDate() - 1) // la veille
    deadline.setHours(20, 0, 0, 0)
  } else {
    deadline.setHours(12, 0, 0, 0)
  }
  return deadline
}

/**
 * Vrai si le client peut encore annuler sa réservation à l'instant `now` (en millisecondes).
 * Le frontend ne fait que masquer le bouton : le backend refait la vérification.
 */
export function canCancel(startDatetime: string, now: number): boolean {
  return now <= cancelDeadline(startDatetime).getTime()
}

/**
 * L'abonnement utilisable pour une séance, s'il y en a un (mêmes règles que `is_usable_on` du backend) :
 * actif, pour l'activité de la séance, valable à la date de la séance et avec au moins un crédit.
 * Le frontend ne fait qu'informer : le backend refait la vérification avant de décompter le crédit.
 */
export function usableSubscription(
  subscriptions: readonly Subscription[],
  activityId: string,
  startDatetime: string,
): Subscription | undefined {
  // "2026-12-10T18:30:00" -> "2026-12-10" : au format AAAA-MM-JJ, les dates se comparent comme du texte
  const day = startDatetime.slice(0, 10)
  const usable = subscriptions.find(
    (subscription) =>
      subscription.status === 'active' &&
      subscription.activity_id === activityId &&
      subscription.start_date !== null &&
      subscription.start_date <= day &&
      (subscription.end_date === null || day <= subscription.end_date) &&
      subscription.remaining_sessions > 0, 
  )
  if (usable) return usable
  const today = new Date().toLocaleDateString('sv-SE') // "AAAA-MM-JJ", à l'heure locale
  const active = subscriptions.find((s) => s.status === 'active' && s.activity_id === activityId)
  const activeFinished =
    active === undefined || active.remaining_sessions === 0 || (active.end_date !== null && active.end_date < today)
  if (!activeFinished) return undefined

  return subscriptions.find((s) => s.status === 'pending_activation' && s.activity_id === activityId)
}

/** Message affiché quand une action sur une réservation ou une séance échoue. */
export function reservationErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    // 400 = une règle de réservation est refusée : le backend dit laquelle, dans une phrase
    // faite pour être affichée (« Cette séance est complète », « Le délai d'annulation est dépassé »…)
    if (error.status === 400) return `${error.message}.`
    if (error.status === 403) return "Vous n'avez pas le droit de faire cette action."
    if (error.status === 404) return "Cette séance ou cette réservation n'existe plus."
  }
  return 'Action impossible pour le moment, réessayez plus tard.'
}
