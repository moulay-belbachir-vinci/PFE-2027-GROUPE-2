import { describe, expect, it } from 'vitest'

import type { Schedule } from '../types/scheduleType'
import { lastSlotOfDay, toMinutes, toTime } from './scheduleTime'

const slot = (id: string, day: number, start: string, end: string, active = true): Schedule => ({
  id,
  activity_id: 'a',
  day_of_week: day,
  start_time: start,
  end_time: end,
  active,
})

describe('scheduleTime', () => {
  it('convertit les heures en minutes et inversement', () => {
    expect(toMinutes('18:30:00')).toBe(1110)
    expect(toMinutes('09:05')).toBe(545)
    expect(toTime(545)).toBe('09:05')
  })

  it('trouve le dernier créneau actif du jour', () => {
    const schedules = [
      slot('1', 1, '18:30:00', '19:15:00'),
      slot('2', 1, '20:15:00', '21:00:00', false),
      slot('3', 1, '19:30:00', '20:15:00'),
      slot('4', 2, '22:00:00', '22:45:00'),
    ]
    expect(lastSlotOfDay(schedules, 1)?.id).toBe('3')
    expect(lastSlotOfDay(schedules, 3)).toBeUndefined()
  })
})
