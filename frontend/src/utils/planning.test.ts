import { describe, expect, it } from 'vitest'

import type { ActivitySchedule, Schedule } from '../types/scheduleType'
import type { SessionPlanning } from '../types/sessionType'
import { addDays, daysBetween, previewGeneration, toIsoDate } from './planning'

const schedule = (id: string, day_of_week: number, start_time: string, active = true): Schedule => ({
  id,
  activity_id: 'aquabike',
  day_of_week,
  start_time,
  end_time: '23:00:00',
  active,
})

const activities: ActivitySchedule[] = [
  {
    activity_id: 'aquabike',
    activity_name: 'Aquabike',
    // lundi 18h30 + mercredi 17h45 ; le créneau du vendredi est désactivé
    schedules: [schedule('mon', 1, '18:30:00'), schedule('wed', 3, '17:45:00'), schedule('fri', 5, '12:30:00', false)],
  },
  { activity_id: 'aquagym', activity_name: 'Aquagym', schedules: [schedule('tue', 2, '09:45:00')] },
]

const existing = (schedule_id: string, start_datetime: string): SessionPlanning => ({
  id: start_datetime,
  schedule_id,
  activity_id: 'aquabike',
  activity_name: 'Aquabike',
  start_datetime,
  end_datetime: start_datetime,
  capacity: 16,
  status: 'PLANNED',
})

describe('dates', () => {
  it('formate en AAAA-MM-JJ local et ajoute des jours en changeant de mois', () => {
    expect(toIsoDate(new Date(2026, 11, 9))).toBe('2026-12-09')
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
  })

  it('compte les jours bornes comprises, 0 si la fin est avant le début', () => {
    expect(daysBetween('2026-12-07', '2026-12-13')).toBe(7)
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(3) // passage à l'heure d'été
    expect(daysBetween('2026-12-13', '2026-12-07')).toBe(0)
  })
})

describe('previewGeneration', () => {
  // semaine du lundi 7 au dimanche 13 décembre 2026
  it('compte un créneau actif par jour correspondant, pour les activités choisies', () => {
    expect(previewGeneration(activities, [], ['aquabike'], '2026-12-07', '2026-12-13')).toEqual({ total: 2, existing: 0 })
    expect(previewGeneration(activities, [], ['aquabike', 'aquagym'], '2026-12-07', '2026-12-20')).toEqual({
      total: 6,
      existing: 0,
    })
  })

  it('repère les séances déjà au planning', () => {
    const sessions = [existing('mon', '2026-12-07T18:30:00'), existing('mon', '2026-12-14T18:30:00')]
    expect(previewGeneration(activities, sessions, ['aquabike'], '2026-12-07', '2026-12-13')).toEqual({
      total: 2,
      existing: 1,
    })
  })

  it('ne compte rien pour une période invalide', () => {
    expect(previewGeneration(activities, [], ['aquabike'], '2026-12-13', '2026-12-07')).toEqual({ total: 0, existing: 0 })
    expect(previewGeneration(activities, [], ['aquabike'], '2026-01-01', '2028-01-01')).toEqual({ total: 0, existing: 0 })
  })
})
