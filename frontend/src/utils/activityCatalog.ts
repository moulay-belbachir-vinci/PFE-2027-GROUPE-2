import type { Formula } from '../types/formula'
import type { Schedule } from '../types/scheduleType'

const IMG = '/images/kineline'

/** Le filtre « Quand êtes-vous libre ? » de la page Activités. */
export type Moment = 'all' | 'am' | 'noon' | 'pm' | 'sat'

export const MOMENTS: readonly { value: Moment; label: string }[] = [
  { value: 'all', label: 'Tous' },
  { value: 'am', label: 'Matin' },
  { value: 'noon', label: 'Midi' },
  { value: 'pm', label: 'Soir' },
  { value: 'sat', label: 'Samedi' },
]

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']

/** "09:45:00" -> "09:45" */
const hhmm = (time: string) => time.slice(0, 5)

/** Le moment d'un créneau : le samedi à part, sinon matin (< 12 h), midi (< 16 h) ou soir. */
export function momentOf(dayOfWeek: number, startTime: string): Exclude<Moment, 'all'> {
  if (dayOfWeek === 6) return 'sat'
  const time = hhmm(startTime)
  if (time < '12:00') return 'am'
  if (time < '16:00') return 'noon'
  return 'pm'
}

export interface DaySlots {
  day: string
  /** Heures de début, triées : ["18:30", "19:30"] */
  times: string[]
}

/**
 * Les créneaux actifs regroupés par jour (lundi -> dimanche), en ne gardant que ceux du moment choisi.
 * Un jour sans créneau correspondant n'apparaît pas.
 */
export function scheduleByDay(schedules: readonly Schedule[], moment: Moment = 'all'): DaySlots[] {
  return DAYS.map((day, index) => ({
    day,
    times: schedules
      .filter((s) => s.active && s.day_of_week === index + 1)
      .filter((s) => moment === 'all' || momentOf(s.day_of_week, s.start_time) === moment)
      .map((s) => hhmm(s.start_time))
      .sort(),
  })).filter((d) => d.times.length > 0)
}

/** Le prix d'appel d'une activité : la formule à nombre de séances la moins chère (« dès 105 € / 10 séances »). */
export function cheapestFormula(formulas: readonly Formula[]): Formula | null {
  const counted = formulas.filter((f) => f.active && f.session_count !== null)
  if (counted.length === 0) return null
  return counted.reduce((best, f) => (f.price_cents < best.price_cents ? f : best))
}

/** 10500 -> "105 €", 10550 -> "105,50 €" */
export function formatPrice(cents: number): string {
  const euros = cents / 100
  return `${euros.toLocaleString('fr-BE', { minimumFractionDigits: Number.isInteger(euros) ? 0 : 2 })} €`
}

/** Ce que la base ne contient pas : photo, public, intensité et accroche de chaque cours. */
export interface ActivityInfo {
  image?: string
  imageAlt?: string
  /** Badge sur la photo (ex. « 60 ans et + ») */
  audience?: string
  /** 1 = douce, 2 = soutenue, 3 = forte */
  intensity?: 1 | 2 | 3
  text: string
}

export const INTENSITY_LABELS = { 1: 'douce', 2: 'soutenue', 3: 'forte' } as const

// textes repris de kineline.be (pages Aquagym senior, Aquapower et Aquabike)
const INFO: Record<string, ActivityInfo> = {
  aquagym: {
    image: `${IMG}/service-aqualine.jpg`,
    imageAlt: "Cours d'aquagym avec une coach au bord du bassin",
    audience: '60 ans et +',
    intensity: 1,
    text: 'Garder la forme tout en douceur. Pas besoin de savoir nager.',
  },
  aquapower: {
    image: `${IMG}/offre-aquafitness.jpg`,
    imageAlt: "Cours d'aquapower avec des haltères en mousse",
    audience: 'Tous niveaux',
    intensity: 2,
    text: "Cardio, renfo et gainage : la version tonique de l'aquagym.",
  },
  aquabike: {
    image: `${IMG}/service-aquabike.jpg`,
    imageAlt: "Cours d'aquabike : une rangée de vélos dans le bassin",
    audience: 'Aussi le samedi',
    intensity: 3,
    text: "Pédaler dans l'eau : jambes toniques, sans impact sur les articulations.",
  },
}

/** Les infos de présentation d'une activité d'après son nom ; une activité inconnue a une présentation neutre. */
export function activityInfo(name: string): ActivityInfo {
  return INFO[name.trim().toLowerCase()] ?? { text: 'Un cours collectif de 45 minutes dans notre bassin chauffé.' }
}
