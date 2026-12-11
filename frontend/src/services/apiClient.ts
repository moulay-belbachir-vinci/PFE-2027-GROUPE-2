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
 * - envoie le body en JSON (sauf un `FormData` : le navigateur met lui-même son Content-Type) ;
 * - lève une `ApiError` quand la réponse n'est pas 2xx.
 */
async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers)
    const token = getToken()
    if (token) headers.set('Authorization', `Bearer ${token}`)
    // FormData (envoi de fichier) : surtout pas de Content-Type à la main, il doit contenir le
    // « boundary » qui sépare les champs, et seul le navigateur le connaît.
    const isForm = options.body instanceof FormData
    if (options.body && !isForm && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

    const response = await fetch(`/api${path}`, { ...options, headers })
    if (!response.ok) await throwApiError(response, token)

    return (await readJson(response)) as T
}

/**
 * Comme `apiFetch`, mais pour une réponse qui n'est pas du JSON (un fichier PDF, une image…) :
 * renvoie le contenu brut sous forme de `Blob`.
 */
async function apiFetchBlob(path: string): Promise<Blob> {
    const headers = new Headers()
    const token = getToken()
    if (token) headers.set('Authorization', `Bearer ${token}`)

    const response = await fetch(`/api${path}`, { headers })
    if (!response.ok) await throwApiError(response, token)

    return response.blob()
}

/** Lève l'`ApiError` correspondant à une réponse non 2xx. */
async function throwApiError(response: Response, token: string | null): Promise<never> {
    const body = await readJson(response)
    const { code, message } = (body ?? {}) as { code?: string; message?: string }
    // Seulement si on avait envoyé un token : un 401 sur le login (mauvais mot de passe)
    // ne doit pas déconnecter ni rediriger.
    if (response.status === 401 && token) onUnauthorized?.()
    throw new ApiError(response.status, code ?? 'unknown_error', message ?? response.statusText)
}

export { ApiError, apiFetch, apiFetchBlob, setOnUnauthorized }
