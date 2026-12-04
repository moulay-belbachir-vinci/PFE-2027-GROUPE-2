import { vi } from 'vitest'

/**
 * Remplace le `fetch` global par un mock qui répond `status` avec `body` en JSON.
 * Renvoie le mock pour vérifier les appels (`expect(fetchMock).toHaveBeenCalledWith(...)`).
 * `src/test/setup.ts` remet le vrai `fetch` après chaque test (`vi.unstubAllGlobals`).
 */
function mockFetch(status: number, body?: unknown) {
  const fetchMock = vi.fn<typeof fetch>(async () =>
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Les headers envoyés lors du n-ième appel au mock (0 par défaut). */
function sentHeaders(fetchMock: ReturnType<typeof mockFetch>, call = 0): Headers {
  const init = fetchMock.mock.calls[call]?.[1]
  return new Headers(init?.headers)
}

export { mockFetch, sentHeaders }
