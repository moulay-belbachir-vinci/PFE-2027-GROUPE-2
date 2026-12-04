import { describe, expect, it } from 'vitest'

import { mockFetch } from '../test/mockFetch'
import { fetchHealth } from './health'

describe('fetchHealth', () => {
  it("renvoie l'état de GET /api/health", async () => {
    mockFetch(200, { api: 'ok', db: 'ok' })

    await expect(fetchHealth()).resolves.toEqual({ api: 'ok', db: 'ok' })
  })

  it("lève « API injoignable » quand l'API répond en erreur", async () => {
    mockFetch(503, { code: 'internal_error', message: 'db down' })

    await expect(fetchHealth()).rejects.toThrow('API injoignable')
  })
})
