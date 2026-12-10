import { describe, expect, it } from 'vitest'

import type { Formula } from '../types/formula'
import type { Schedule } from '../types/scheduleType'
import { activityInfo, cheapestFormula, formatPrice, momentOf, scheduleByDay } from './activityCatalog'

const slot = (id: string, day: number, start: string, active = true): Schedule => ({
  id,
  activity_id: 'a',
  day_of_week: day,
  start_time: start,
  end_time: '23:00:00',
  active,
})

const formula = (price_cents: number, session_count: number, active = true): Formula => ({
  id: String(price_cents),
  activity_id: 'a',
  description: '',
  session_count,
  price_cents,
  active,
  validity: '105 days',
})

describe('momentOf', () => {
  it('range le samedi à part, puis matin / midi / soir selon l’heure de début', () => {
    expect(momentOf(6, '18:30:00')).toBe('sat')
    expect(momentOf(1, '09:45:00')).toBe('am')
    expect(momentOf(5, '12:30:00')).toBe('noon')
    expect(momentOf(3, '17:45:00')).toBe('pm')
  })
})

describe('scheduleByDay', () => {
  const schedules = [
    slot('1', 3, '19:30:00'),
    slot('2', 1, '18:30:00'),
    slot('3', 3, '17:45:00'),
    slot('4', 6, '09:00:00'),
    slot('5', 2, '10:00:00', false),
  ]

  it('regroupe les créneaux actifs par jour, dans l’ordre, avec les heures triées', () => {
    expect(scheduleByDay(schedules)).toEqual([
      { day: 'Lundi', times: ['18:30'] },
      { day: 'Mercredi', times: ['17:45', '19:30'] },
      { day: 'Samedi', times: ['09:00'] },
    ])
  })

  it('ne garde que les créneaux du moment choisi', () => {
    expect(scheduleByDay(schedules, 'sat')).toEqual([{ day: 'Samedi', times: ['09:00'] }])
    expect(scheduleByDay(schedules, 'am')).toEqual([])
  })
})

describe('cheapestFormula', () => {
  it('prend la formule à nombre de séances la moins chère, active', () => {
    expect(cheapestFormula([formula(14000, 10), formula(11000, 10), formula(42000, 40), formula(5000, 10, false)])?.price_cents).toBe(11000)
  })

  it('renvoie null sans formule active', () => {
    expect(cheapestFormula([formula(42000, 40, false)])).toBeNull()
  })
})

describe('formatPrice', () => {
  it('affiche des euros, avec des centimes seulement si besoin', () => {
    expect(formatPrice(10500)).toBe('105 €')
    expect(formatPrice(10550)).toBe('105,50 €')
  })
})

describe('activityInfo', () => {
  it('trouve une activité connue sans tenir compte de la casse', () => {
    expect(activityInfo('AquaGym').audience).toBe('60 ans et +')
  })

  it('donne une présentation neutre à une activité inconnue', () => {
    expect(activityInfo('Natation').image).toBeUndefined()
  })
})
