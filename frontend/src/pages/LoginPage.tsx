import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useOutletContext } from 'react-router-dom'

import { Button, PasswordField, TextField } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import { resendVerification } from '../services/auth'
import { isRoleAllowed, type Role } from '../types/auth'
import type { Context } from '../types/context'

/** `state` posé par <ProtectedRoute> ou par la réinitialisation de mot de passe. */
interface LoginState {
  from?: string
  minRole?: Role
  roles?: readonly Role[]
  passwordResetSuccess?: boolean
}

const LoginPage = () => {
  const { user, authLoading, login } = useOutletContext<Context>()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // identifiants corrects mais e-mail d'inscription pas encore confirmé
  const [unverified, setUnverified] = useState(false)
  const [info, setInfo] = useState('')

  // Déjà connecté (ou connexion réussie) : retour à la page demandée si le rôle y a accès, sinon à l'accueil vitrine.
  // Pas de redirection vers l'espace du rôle : la plateforme est accessible via le bouton profil.
  const loginState = location.state as LoginState | null
  if (user) {
    const target =
      loginState?.from && isRoleAllowed(user.role, loginState.minRole, loginState.roles)
        ? loginState.from
        : '/'
    return <Navigate to={target} replace />
  }
  if (authLoading) return null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault() // sinon le navigateur recharge la page
    setError('')
    setInfo('')
    setUnverified(false)
    setSubmitting(true)
    try {
      await login(email, password)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'email_not_verified') {
        setUnverified(true)
        setError("Votre adresse e-mail n'est pas encore confirmée. Cliquez sur le lien reçu par e-mail.")
        return
      }
      setError(
        error instanceof ApiError && error.status === 401
          ? 'Identifiants incorrects.'
          : 'Connexion impossible pour le moment, réessayez plus tard.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleResend = async () => {
    setSubmitting(true)
    try {
      const response = await resendVerification(email)
      setError('')
      setUnverified(false)
      setInfo(response.message)
    } catch {
      setError("Impossible de renvoyer l'e-mail pour le moment, réessayez plus tard.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-8 px-6 py-16">
      <h1 className="text-4xl">Connexion</h1>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {(location.state as LoginState | null)?.passwordResetSuccess && !error && (
          <p className="m-0 border-l-6 border-kl-teal bg-kl-grey-100 px-4 py-3 font-medium text-kl-teal">
            Mot de passe modifié avec succès. Vous pouvez maintenant vous connecter.
          </p>
        )}
        {error && (
          <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
            {error}
          </p>
        )}
        {unverified && (
          <button
            type="button"
            onClick={handleResend}
            disabled={submitting}
            className="cursor-pointer border-0 bg-transparent p-0 text-left text-sm font-semibold text-kl-teal underline hover:text-kl-teal-dark disabled:opacity-45"
          >
            Renvoyer l'e-mail de confirmation
          </button>
        )}
        {info && (
          <p className="m-0 border-l-6 border-kl-teal bg-kl-grey-100 px-4 py-3 font-medium text-kl-teal">
            {info}
          </p>
        )}

        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={submitting}
        />
        <PasswordField
          label="Mot de passe"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          disabled={submitting}
        />

        <Button type="submit" fullWidth disabled={submitting || !email || !password}>
          {submitting ? 'Connexion…' : 'Se connecter'}
        </Button>

        <Link
          to="/mot-de-passe-oublie"
          className="text-center text-sm font-semibold text-kl-teal underline hover:text-kl-teal-dark"
        >
          Mot de passe oublié ?
        </Link>

        <p className="m-0 text-center text-sm">
          Pas encore de compte ?{' '}
          <Link to="/inscription" className="font-semibold text-kl-teal underline hover:text-kl-teal-dark">
            S'inscrire
          </Link>
        </p>
      </form>
    </main>
  )
}

export default LoginPage
