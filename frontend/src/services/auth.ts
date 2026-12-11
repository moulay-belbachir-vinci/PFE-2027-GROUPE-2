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

/** Données du formulaire d'inscription (date au format AAAA-MM-JJ). */
interface RegisterPayload {
    first_name: string
    last_name: string
    email: string
    birth_date: string
    password: string
}

/**
 * POST /api/auth/register : crée un compte client NON confirmé et envoie le lien par e-mail.
 * Email déjà utilisé -> `ApiError` 409 ; champ invalide -> 422.
 */
async function register(payload: RegisterPayload): Promise<{ message: string }> {
    return apiFetch<{ message: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
    })
}

/** POST /api/auth/verify-email : le jeton lu dans le lien. Invalide ou expiré -> `ApiError` 400. */
async function verifyEmail(token: string): Promise<{ message: string }> {
    return apiFetch<{ message: string }>('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token }),
    })
}

/** POST /api/auth/resend-verification : réponse identique que le compte existe ou non. */
async function resendVerification(email: string): Promise<{ message: string }> {
    return apiFetch<{ message: string }>('/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email }),
    })
}

export type { RegisterPayload }
export {
    login,
    getMe,
    forgotPassword,
    resetPassword,
    changePassword,
    register,
    verifyEmail,
    resendVerification,
}
