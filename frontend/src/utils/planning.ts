import type { ActivitySchedule } from '../types/scheduleType'
import type { SessionPlanning } from '../types/sessionType'

/** Durée maximale d'une génération, en jours (garde-fou contre une faute de frappe dans l'année). */
export const MAX_GENERATION_DAYS = 366

/** Date locale au format "AAAA-MM-JJ" (celui des <input type="date"> et du backend). */
export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** "2026-12-09" -> Date à minuit, heure locale (pas `new Date("2026-12-09")`, qui serait en UTC). */
export function fromIsoDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** `isoDate` + `days` jours, au format "AAAA-MM-JJ". */
export function addDays(isoDate: string, days: number): string {
  const date = fromIsoDate(isoDate)
  date.setDate(date.getDate() + days)
  return toIsoDate(date)
}

/** Nombre de jours de `start` à `end`, les deux compris (0 si `end` est avant `start`). */
export function daysBetween(start: string, end: string): number {
  const ms = fromIsoDate(end).getTime() - fromIsoDate(start).getTime()
  // Math.round : un passage à l'heure d'été/hiver fait un jour de 23 ou 25 heures
  return Math.max(0, Math.round(ms / 86_400_000) + 1)
}

export interface GenerationPreview {
  /** Séances que la période couvre, d'après les créneaux actifs */
  total: number
  /** Parmi elles, celles qui sont déjà au planning (le backend les ignore) */
  existing: number
}

/**
 * Ce que va produire POST /api/planning, calculé comme le backend (`session_service::create`) :
 * une séance par créneau actif des activités choisies, pour chaque jour de la période qui tombe
 * le bon jour de la semaine. Les séances déjà au planning sont comptées à part (ON CONFLICT DO NOTHING).
 *
 * Les jours de fermeture (table closure) ne sont pas connus du frontend : le backend peut donc
 * en créer moins que `total - existing`.
 */
export function previewGeneration(
  activities: readonly ActivitySchedule[],
  sessions: readonly SessionPlanning[],
  activityIds: readonly string[],
  start: string,
  end: string,
): GenerationPreview {
  const days = daysBetween(start, end)
  if (days === 0 || days > MAX_GENERATION_DAYS) return { total: 0, existing: 0 }

  // une séance existante = son créneau + son début à la minute près ("2026-12-10T18:30")
  const planned = new Set(sessions.map((session) => `${session.schedule_id}|${session.start_datetime.slice(0, 16)}`))

  let total = 0
  let existing = 0
  for (let offset = 0; offset < days; offset++) {
    const day = addDays(start, offset)
    // getDay() : 0 = dimanche ; le backend numérote du lundi (1) au dimanche (7)
    const dayOfWeek = ((fromIsoDate(day).getDay() + 6) % 7) + 1
    for (const activity of activities) {
      if (!activityIds.includes(activity.activity_id)) continue
      for (const schedule of activity.schedules) {
        if (!schedule.active || schedule.day_of_week !== dayOfWeek) continue
        total++
        if (planned.has(`${schedule.id}|${day}T${schedule.start_time.slice(0, 5)}`)) existing++
      }
    }
  }
  return { total, existing }
}
