import { afterEach, describe, expect, it, vi } from 'vitest'

import { mockFetch, sentHeaders } from '../test/mockFetch'
import { ApiError, apiFetch, setOnUnauthorized } from './apiClient'
import { setToken } from './tokenStorage'

describe('apiFetch', () => {
  afterEach(() => setOnUnauthorized(null))

  it('préfixe le chemin par /api et renvoie le JSON', async () => {
    const fetchMock = mockFetch(200, { hello: 'world' })

    const data = await apiFetch<{ hello: string }>('/health')

    expect(data).toEqual({ hello: 'world' })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/health')
  })

  it("n'envoie pas d'en-tête Authorization sans token", async () => {
    const fetchMock = mockFetch(200, {})

    await apiFetch('/health')

    expect(sentHeaders(fetchMock).has('Authorization')).toBe(false)
  })

  it('ajoute Authorization: Bearer quand un token est enregistré', async () => {
    setToken('abc.def.ghi')
    const fetchMock = mockFetch(200, {})

    await apiFetch('/auth/me')

    expect(sentHeaders(fetchMock).get('Authorization')).toBe('Bearer abc.def.ghi')
  })

  it('envoie le body en JSON avec la méthode demandée', async () => {
    const fetchMock = mockFetch(200, {})

    await apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email: 'a@b.be' }) })

    const init = fetchMock.mock.calls[0][1]!
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"email":"a@b.be"}')
    expect(sentHeaders(fetchMock).get('Content-Type')).toBe('application/json')
  })

  it('renvoie null quand la réponse est vide', async () => {
    mockFetch(204)

    await expect(apiFetch('/quelque-chose')).resolves.toBeNull()
  })

  it("lève une ApiError avec le code et le message du backend", async () => {
    mockFetch(403, { code: 'forbidden', message: 'Accès refusé' })

    const error = await apiFetch('/users').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 403, code: 'forbidden', message: 'Accès refusé' })
  })

  it("lève une ApiError même quand le body d'erreur n'est pas du JSON", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('Bad Gateway', { status: 502, statusText: 'Bad Gateway' })))

    const error = await apiFetch('/health').catch((e: unknown) => e)

    expect(error).toMatchObject({ status: 502, code: 'unknown_error', message: 'Bad Gateway' })
  })

  it('appelle onUnauthorized sur un 401 quand un token a été envoyé', async () => {
    setToken('expire')
    const handler = vi.fn()
    setOnUnauthorized(handler)
    mockFetch(401, { code: 'unauthorized', message: 'Token invalide' })

    await expect(apiFetch('/auth/me')).rejects.toBeInstanceOf(ApiError)

    expect(handler).toHaveBeenCalledOnce()
  })

  it("n'appelle pas onUnauthorized sur un 401 sans token (ex. mauvais mot de passe)", async () => {
    const handler = vi.fn()
    setOnUnauthorized(handler)
    mockFetch(401, { code: 'unauthorized', message: 'Email ou mot de passe incorrect' })

    await expect(apiFetch('/auth/login', { method: 'POST' })).rejects.toBeInstanceOf(ApiError)

    expect(handler).not.toHaveBeenCalled()
  })

  it("n'appelle pas onUnauthorized sur une autre erreur", async () => {
    setToken('abc.def.ghi')
    const handler = vi.fn()
    setOnUnauthorized(handler)
    mockFetch(403, { code: 'forbidden', message: 'Accès refusé' })

    await expect(apiFetch('/users')).rejects.toBeInstanceOf(ApiError)

    expect(handler).not.toHaveBeenCalled()
  })

  it('ne force pas Content-Type application/json quand le body est un FormData', async () => {
    const fetchMock = mockFetch(201, { ok: true })
    const form = new FormData()
    form.append('file', new File(['abc'], 'certificat.pdf', { type: 'application/pdf' }))

    await apiFetch('/subscription-deferrals', { method: 'POST', body: form })

    expect(sentHeaders(fetchMock).has('Content-Type')).toBe(false)
  })
})
