import { describe, expect, it } from 'vitest'

import type { UserAccount } from '../types/auth'
import { mockFetch, sentHeaders } from '../test/mockFetch'
import { ApiError } from './apiClient'
import { setToken } from './tokenStorage'
import { getUsers, updateUserRole } from './users'

const account: UserAccount = {
  id: '0190a7c2-0000-7000-8000-000000000001',
  first_name: 'Jane',
  last_name: 'Doe',
  email: 'jane@kineline.be',
  birth_date: '2000-01-01',
  role: 'client',
}

describe('getUsers', () => {
  it('renvoie les comptes de GET /api/users', async () => {
    const fetchMock = mockFetch(200, [account])

    await expect(getUsers()).resolves.toEqual([account])
    expect(fetchMock.mock.calls[0][0]).toBe('/api/users')
  })

  it('envoie le token enregistré', async () => {
    setToken('abc.def.ghi')
    const fetchMock = mockFetch(200, [])

    await getUsers()

    expect(sentHeaders(fetchMock).get('Authorization')).toBe('Bearer abc.def.ghi')
  })

  it("lève une ApiError 403 quand l'utilisateur n'est pas admin", async () => {
    setToken('client')
    mockFetch(403, { code: 'forbidden', message: "Vous n'avez pas les droits nécessaires" })

    const error = await getUsers().catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 403, code: 'forbidden' })
  })
})

describe('updateUserRole', () => {
  it('envoie le rôle en PATCH /api/users/:id/role', async () => {
    const fetchMock = mockFetch(200, { ...account, role: 'student' })

    await updateUserRole(account.id, 'student')

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`/api/users/${account.id}/role`)
    expect(init?.method).toBe('PATCH')
    expect(JSON.parse(init?.body as string)).toEqual({ role: 'student' })
    expect(sentHeaders(fetchMock).get('Content-Type')).toBe('application/json')
  })

  it('renvoie le compte à jour', async () => {
    mockFetch(200, { ...account, role: 'admin' })

    await expect(updateUserRole(account.id, 'admin')).resolves.toEqual({ ...account, role: 'admin' })
  })

  it.each([
    [403, 'forbidden'],
    [404, 'not_found'],
  ])('lève une ApiError %i (%s)', async (status, code) => {
    mockFetch(status, { code, message: 'Refusé' })

    await expect(updateUserRole(account.id, 'admin')).rejects.toMatchObject({ status, code })
  })
})
