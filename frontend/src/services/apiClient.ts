import { getToken } from './tokenStorage'

/** Erreur renvoyée par l'API : le backend répond toujours `{ code, message }` (voir errors.rs). */
class ApiError extends Error {
    status: number;
    code: string;

    constructor(status: number, code: string, message: string) {
        super(message)
        this.name = 'ApiError'
        this.status = status
        this.code = code
    }
}

// Appelé quand l'API refuse le token (401) : l'App s'y abonne pour déconnecter l'utilisateur.
let onUnauthorized: (() => void) | null = null

function setOnUnauthorized(handler: (() => void) | null): void {
    onUnauthorized = handler
}

/** Lit le body en JSON, ou `null` s'il est vide ou n'est pas du JSON. */
async function readJson(response: Response): Promise<unknown> {
    const text = await response.text()
    if (!text) return null
    try {
        return JSON.parse(text)
    } catch {
        return null
    }
}

/**
 * `fetch` vers `/api{path}` qui :
 * - ajoute `Authorization: Bearer <token>` quand un token est enregistré ;
 * - envoie le body en JSON ;
 * - lève une `ApiError` quand la réponse n'est pas 2xx.
 */
async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers)
    const token = getToken()
    if (token) headers.set('Authorization', `Bearer ${token}`)
    if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

    const response = await fetch(`/api${path}`, { ...options, headers })
    const body = await readJson(response)

    if (!response.ok) {
        const { code, message } = (body ?? {}) as { code?: string; message?: string }
        // Seulement si on avait envoyé un token : un 401 sur le login (mauvais mot de passe)
        // ne doit pas déconnecter ni rediriger.
        if (response.status === 401 && token) onUnauthorized?.()
        throw new ApiError(response.status, code ?? 'unknown_error', message ?? response.statusText)
    }

    return body as T
}

export { ApiError, apiFetch, setOnUnauthorized }
