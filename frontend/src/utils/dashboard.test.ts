import { describe, expect, it } from 'vitest'

import type { SessionPlanning } from '../types/sessionType'
import { greeting, sessionsBetween, sessionsOfDay } from './dashboard'

const session = (start: string, overrides: Partial<SessionPlanning> = {}): SessionPlanning => ({
  id: start,
  schedule_id: 'sch',
  activity_id: 'act',
  activity_name: 'Aquabike',
  start_datetime: start,
  end_datetime: start,
  capacity: 10,
  status: 'PLANNED',
  ...overrides,
})

// mercredi 9 décembre 2026, 14h (heure locale)
const now = new Date('2026-12-09T14:00:00')

describe('sessionsOfDay', () => {
  it("garde toutes les séances d'aujourd'hui, passées comprises, dans l'ordre", () => {
    const sessions = [
      session('2026-12-09T18:00:00'),
      session('2026-12-10T09:00:00'),
      session('2026-12-09T09:00:00'),
      session('2026-12-08T18:00:00'),
    ]
    expect(sessionsOfDay(sessions, now).map((s) => s.start_datetime)).toEqual([
      '2026-12-09T09:00:00',
      '2026-12-09T18:00:00',
    ])
  })
})

describe('sessionsBetween', () => {
  it("garde les séances de maintenant à la fin du n-ième jour, sans celles déjà commencées", () => {
    const sessions = [
      session('2026-12-09T09:00:00'), // déjà commencée
      session('2026-12-15T23:30:00'), // dernier jour (7e) : gardée
      session('2026-12-16T08:00:00'), // 8e jour : exclue
      session('2026-12-09T18:00:00'),
    ]
    expect(sessionsBetween(sessions, now, 7).map((s) => s.start_datetime)).toEqual([
      '2026-12-09T18:00:00',
      '2026-12-15T23:30:00',
    ])
  })
})

describe('greeting', () => {
  it('dit bonsoir à partir de 18h', () => {
    expect(greeting(new Date('2026-12-09T17:59:00'))).toBe('Bonjour')
    expect(greeting(new Date('2026-12-09T18:00:00'))).toBe('Bonsoir')
  })
})
