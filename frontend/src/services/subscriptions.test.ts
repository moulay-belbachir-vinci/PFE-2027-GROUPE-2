import { describe, expect, it } from 'vitest'

import { mockFetch, sentHeaders } from '../test/mockFetch'
import type { Subscription } from '../types/subscription'
import { getMySubscriptions } from './subscriptions'
import { setToken } from './tokenStorage'

const subscription: Subscription = {
  id: '0190a7c2-0000-7000-8000-00000000000c',
  user_id: '0190a7c2-0000-7000-8000-000000000001',
  formula_id: '0190a7c2-0000-7000-8000-00000000000d',
  activity_id: '0190a7c2-0000-7000-8000-00000000000e',
  price_paid_cents: 11000,
  remaining_sessions: 9,
  start_date: '2026-12-01',
  end_date: '2027-01-04',
  status: 'active',
  created_at: '2026-12-01T10:00:00Z',
  activity_name: 'Aquabike',
  formula_description: '10 séances (15 semaines)',
}

describe('getMySubscriptions', () => {
  it('renvoie les abonnements de GET /api/subscriptions/me avec le token', async () => {
    setToken('abc.def.ghi')
    const fetchMock = mockFetch(200, [subscription])

    await expect(getMySubscriptions()).resolves.toEqual([subscription])
    expect(fetchMock.mock.calls[0][0]).toBe('/api/subscriptions/me')
    expect(sentHeaders(fetchMock).get('Authorization')).toBe('Bearer abc.def.ghi')
  })

  it('lève une ApiError quand le backend refuse', async () => {
    mockFetch(500, { code: 'internal_error', message: 'Erreur interne du serveur' })

    await expect(getMySubscriptions()).rejects.toMatchObject({ status: 500 })
  })
})
