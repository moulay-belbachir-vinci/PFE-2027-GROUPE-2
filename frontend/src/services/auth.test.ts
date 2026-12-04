import { describe, expect, it } from 'vitest'

import type { User } from '../types/auth'
import { mockFetch, sentHeaders } from '../test/mockFetch'
import { ApiError } from './apiClient'
import { getMe, login } from './auth'
import { setToken } from './tokenStorage'

const user: User = {
  id: '0190a7c2-0000-7000-8000-000000000001',
  first_name: 'Jane',
  last_name: 'Doe',
  email: 'jane@kineline.be',
  role: 'student',
}

describe('login', () => {
  it('envoie email et mot de passe en POST /api/auth/login', async () => {
    const fetchMock = mockFetch(200, { token: 'abc.def.ghi' })

    await login('jane@kineline.be', 'secret')

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/auth/login')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual({ email: 'jane@kineline.be', password: 'secret' })
  })

  it('renvoie le token', async () => {
    mockFetch(200, { token: 'abc.def.ghi' })

    await expect(login('jane@kineline.be', 'secret')).resolves.toBe('abc.def.ghi')
  })

  it('lève une ApiError 401 sur des identifiants incorrects', async () => {
    mockFetch(401, { code: 'unauthorized', message: 'Email ou mot de passe incorrect' })

    const error = await login('jane@kineline.be', 'faux').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 401, message: 'Email ou mot de passe incorrect' })
  })
})

describe('getMe', () => {
  it("renvoie l'utilisateur de GET /api/auth/me", async () => {
    const fetchMock = mockFetch(200, user)

    await expect(getMe()).resolves.toEqual(user)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/auth/me')
  })

  it('envoie le token enregistré', async () => {
    setToken('abc.def.ghi')
    const fetchMock = mockFetch(200, user)

    await getMe()

    expect(sentHeaders(fetchMock).get('Authorization')).toBe('Bearer abc.def.ghi')
  })

  it('lève une ApiError 401 quand le token est invalide', async () => {
    setToken('expire')
    mockFetch(401, { code: 'unauthorized', message: 'Token invalide' })

    await expect(getMe()).rejects.toMatchObject({ status: 401 })
  })
})
