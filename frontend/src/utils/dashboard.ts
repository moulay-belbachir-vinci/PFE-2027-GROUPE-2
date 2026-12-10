import type { SessionPlanning } from '../types/sessionType'

const DAY_MS = 24 * 60 * 60 * 1000

/** Minuit (heure locale) du jour de `date`. */
export function startOfDay(date: Date): Date {
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  return day
}

/** Vrai si `session` commence le même jour (heure locale) que `day`. */
export function isOnDay(session: SessionPlanning, day: Date): boolean {
  return startOfDay(new Date(session.start_datetime)).getTime() === startOfDay(day).getTime()
}

/** Tri chronologique par début de séance. */
export const byStart = (a: SessionPlanning, b: SessionPlanning) =>
  new Date(a.start_datetime).getTime() - new Date(b.start_datetime).getTime()

/**
 * Les séances qui commencent entre `from` (inclus) et la fin du `days`-ième jour à partir de `from`,
 * dans l'ordre chronologique.
 *
 * sessionsBetween(sessions, now, 7) // de maintenant à la fin du 7e jour (aujourd'hui compris)
 */
export function sessionsBetween(sessions: readonly SessionPlanning[], from: Date, days: number): SessionPlanning[] {
  const end = startOfDay(from).getTime() + days * DAY_MS
  return sessions
    .filter((session) => {
      const start = new Date(session.start_datetime).getTime()
      return start >= from.getTime() && start < end
    })
    .sort(byStart)
}

/** Les séances du jour de `now` (passées comprises), dans l'ordre chronologique. */
export function sessionsOfDay(sessions: readonly SessionPlanning[], now: Date): SessionPlanning[] {
  return sessions.filter((session) => isOnDay(session, now)).sort(byStart)
}

/** Vrai pour une séance qui aura bien lieu (ni annulée ni terminée). */
export const isPlanned = (session: SessionPlanning) => session.status === 'PLANNED'

/** Libellé lisible du statut d'une séance. */
export const SESSION_STATUS_LABELS: Record<string, string> = {
  PLANNED: 'Planifiée',
  CANCELED: 'Annulée',
  FINISHED: 'Terminée',
}

/** "Bonjour" le matin et l'après-midi, "Bonsoir" à partir de 18h. */
export const greeting = (now: Date) => (now.getHours() >= 18 ? 'Bonsoir' : 'Bonjour')
