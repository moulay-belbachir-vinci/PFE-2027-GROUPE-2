import { describe, expect, it } from 'vitest'

import { ROLES, hasMinRole } from './auth'

describe('ROLES', () => {
  it('suit la hiérarchie du backend : client < student < admin', () => {
    expect(ROLES).toEqual(['client', 'student', 'admin'])
  })
})

describe('hasMinRole', () => {
  it('accepte un rôle égal au minimum', () => {
    expect(hasMinRole('client', 'client')).toBe(true)
    expect(hasMinRole('student', 'student')).toBe(true)
    expect(hasMinRole('admin', 'admin')).toBe(true)
  })

  it('accepte un rôle plus élevé que le minimum', () => {
    expect(hasMinRole('student', 'client')).toBe(true)
    expect(hasMinRole('admin', 'client')).toBe(true)
    expect(hasMinRole('admin', 'student')).toBe(true)
  })

  it('refuse un rôle plus bas que le minimum', () => {
    expect(hasMinRole('client', 'student')).toBe(false)
    expect(hasMinRole('client', 'admin')).toBe(false)
    expect(hasMinRole('student', 'admin')).toBe(false)
  })
})
