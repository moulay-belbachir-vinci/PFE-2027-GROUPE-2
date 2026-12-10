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

async function forgotPassword(email: string): Promise<{ message: string }> {
    return apiFetch<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
    })
}

async function resetPassword(email: string, code: string, newPassword: string): Promise<{ message: string }> {
    return apiFetch<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code, new_password: newPassword }),
    })
}

async function changePassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
    return apiFetch<{ message: string }>('/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    })
}

export { login, getMe, forgotPassword, resetPassword, changePassword }
