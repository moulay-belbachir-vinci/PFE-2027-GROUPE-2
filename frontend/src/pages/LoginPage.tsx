import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useOutletContext } from 'react-router-dom'

import { Button, PasswordField, TextField } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import type { Context } from '../types/context'

/** `state` posé par <ProtectedRoute> quand il renvoie ici : la page demandée avant la connexion. */
interface LoginState {
  from?: string
}

const LoginPage = () => {
  const { user, authLoading, login } = useOutletContext<Context>()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Déjà connecté (ou connexion réussie) : retour à la page demandée, sinon à l'accueil vitrine.
  // Pas de redirection vers l'espace du rôle : la plateforme est accessible via le bouton profil.
  if (user) return <Navigate to={(location.state as LoginState | null)?.from ?? '/'} replace />
  if (authLoading) return null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault() // sinon le navigateur recharge la page
    setError('')
    setSubmitting(true)
    try {
      await login(email, password)
    } catch (error) {
      setError(
        error instanceof ApiError && error.status === 401
          ? 'Identifiants incorrects.'
          : 'Connexion impossible pour le moment, réessayez plus tard.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-8 px-6 py-16">
      <h1 className="text-4xl">Connexion</h1>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {error && (
          <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
            {error}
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
      </form>
    </main>
  )
}

export default LoginPage
