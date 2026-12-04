import type { LoginResponse, User } from '../types/auth'
import { apiFetch } from './apiClient'

/**
 * POST /api/auth/login : renvoie le JWT.
 * Identifiants incorrects -> `ApiError` avec `status === 401`.
 */
async function login(email: string, password: string): Promise<string> {
    const { token } = await apiFetch<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
    })
    return token
}

/**
 * GET /api/auth/me : l'utilisateur du token enregistré.
 * Token absent, expiré ou invalide -> `ApiError` avec `status === 401`.
 */
async function getMe(): Promise<User> {
    return apiFetch<User>('/auth/me')
}

export { login, getMe }
