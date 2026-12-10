import { describe, expect, it } from 'vitest'

import { toMinutes } from './scheduleTime'

describe('toMinutes', () => {
  it('convertit une heure en minutes depuis minuit', () => {
    expect(toMinutes('18:30:00')).toBe(1110)
    expect(toMinutes('09:05')).toBe(545)
  })
})
