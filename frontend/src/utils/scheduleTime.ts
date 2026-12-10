import type { Schedule } from '../types/scheduleType'

/** Durée d'une séance, en minutes (toutes les séances durent 45 minutes). */
export const SESSION_MINUTES = 45

/** "18:30" ou "18:30:00" -> 1110 (minutes depuis minuit) */
export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

/** 1110 -> "18:30" (format d'un <input type="time">) */
export function toTime(minutes: number): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

/** Le dernier créneau actif d'un jour (celui qui finit le plus tard), ou `undefined` si le jour est vide. */
export function lastSlotOfDay(schedules: readonly Schedule[], day: number): Schedule | undefined {
  return schedules
    .filter((s) => s.active && s.day_of_week === day)
    .reduce<Schedule | undefined>((last, s) => (!last || toMinutes(s.end_time) > toMinutes(last.end_time) ? s : last), undefined)
}
