import { describe, expect, it } from 'vitest'

import type { NewStaffAccount, UserAccount } from '../types/auth'
import { mockFetch, sentHeaders } from '../test/mockFetch'
import { ApiError } from './apiClient'
import { setToken } from './tokenStorage'
import { createStaff, getClients, getUsers, updateStaffRole } from './users'

const account: UserAccount = {
  id: '0190a7c2-0000-7000-8000-000000000001',
  first_name: 'Jane',
  last_name: 'Doe',
  email: 'jane@kineline.be',
  birth_date: '2000-01-01',
  role: 'student',
}

describe('getUsers', () => {
  it('renvoie les comptes de GET /api/users', async () => {
    const fetchMock = mockFetch(200, [account])

    await expect(getUsers()).resolves.toEqual([account])
    expect(fetchMock.mock.calls[0][0]).toBe('/api/users')
  })

  it.each([
    [['client', 'student', 'admin'], '/api/users?roles=client,student,admin'],
    [['client'], '/api/users?roles=client'],
    [[], '/api/users?roles='],
  ] as const)('filtre sur les rôles %j', async (roles, url) => {
    const fetchMock = mockFetch(200, [])

    await getUsers(roles)

    expect(fetchMock.mock.calls[0][0]).toBe(url)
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

describe('getClients', () => {
  it('renvoie les clients de GET /api/clients', async () => {
    const client = { ...account, role: 'client' }
    const fetchMock = mockFetch(200, [client])

    await expect(getClients()).resolves.toEqual([client])
    expect(fetchMock.mock.calls[0][0]).toBe('/api/clients')
  })

  it('lève une ApiError 403 pour un client', async () => {
    mockFetch(403, { code: 'forbidden', message: 'Refusé' })

    await expect(getClients()).rejects.toMatchObject({ status: 403 })
  })
})

describe('createStaff', () => {
  const newAccount: NewStaffAccount = {
    first_name: 'Jane',
    last_name: 'Doe',
    email: 'jane@kineline.be',
    birth_date: '2000-01-01',
    password: 'motdepasse',
    role: 'student',
  }

  it('envoie le compte en POST /api/users et renvoie le compte créé', async () => {
    const fetchMock = mockFetch(201, account)

    await expect(createStaff(newAccount)).resolves.toEqual(account)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/users')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual(newAccount)
    expect(sentHeaders(fetchMock).get('Content-Type')).toBe('application/json')
  })

  it.each([
    [409, 'conflict', 'Un compte existe déjà avec cet email'],
    [422, 'validation_error', 'Adresse email invalide'],
  ])('lève une ApiError %i avec le message du backend', async (status, code, message) => {
    mockFetch(status, { code, message })

    await expect(createStaff(newAccount)).rejects.toMatchObject({ status, code, message })
  })
})

describe('updateStaffRole', () => {
  it('envoie le rôle en PATCH /api/users/:id/role', async () => {
    const fetchMock = mockFetch(200, { ...account, role: 'admin' })

    await expect(updateStaffRole(account.id, 'admin')).resolves.toEqual({ ...account, role: 'admin' })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`/api/users/${account.id}/role`)
    expect(init?.method).toBe('PATCH')
    expect(JSON.parse(init?.body as string)).toEqual({ role: 'admin' })
  })

  it.each([
    [403, 'forbidden'],
    [404, 'not_found'],
  ])('lève une ApiError %i (%s)', async (status, code) => {
    mockFetch(status, { code, message: 'Refusé' })

    await expect(updateStaffRole(account.id, 'admin')).rejects.toMatchObject({ status, code })
  })
})
