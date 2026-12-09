import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useOutletContext } from 'react-router-dom'

import { Button, PasswordField, TextField } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import { forgotPassword, resetPassword } from '../services/auth'
import type { Context } from '../types/context'
import { MIN_PASSWORD_LENGTH } from '../utils/password'

const ForgotPasswordPage = () => {
  const { user, authLoading } = useOutletContext<Context>()
  const navigate = useNavigate()

  const [step, setStep] = useState<'email' | 'reset'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [info, setInfo] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />
  if (authLoading) return null

  const handleRequestCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setInfo('')
    setSubmitting(true)
    try {
      const response = await forgotPassword(email)
      setInfo(response.message)
      setStep('reset')
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Impossible d'envoyer le code pour le moment, réessayez plus tard.",
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleResetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`Le nouveau mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`)
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.')
      return
    }

    setSubmitting(true)
    try {
      await resetPassword(email, code, newPassword)
      navigate('/login', { replace: true, state: { passwordResetSuccess: true } })
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Impossible de réinitialiser le mot de passe pour le moment.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-8 px-6 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl">Mot de passe oublié</h1>
        <p className="m-0 text-sm text-kl-grey-500">
          {step === 'email'
            ? 'Entrez votre adresse e-mail pour recevoir un code de vérification.'
            : `Entrez le code reçu à ${email} puis choisissez un nouveau mot de passe.`}
        </p>
      </div>

      {error && (
        <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
          {error}
        </p>
      )}

      {info && (
        <p className="m-0 border-l-6 border-kl-teal bg-kl-grey-100 px-4 py-3 font-medium text-kl-teal">
          {info}
        </p>
      )}

      {step === 'email' ? (
        <form onSubmit={handleRequestCode} className="flex flex-col gap-6">
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={submitting}
          />

          <Button type="submit" fullWidth disabled={submitting || !email.trim()}>
            {submitting ? 'Envoi…' : 'Envoyer le code'}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="flex flex-col gap-6">
          <TextField
            label="Code de vérification"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="Ex. 123456"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
            disabled={submitting}
          />

          <div className="flex flex-col gap-1">
            <PasswordField
              label="Nouveau mot de passe"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              disabled={submitting}
            />
            <span className="text-xs text-kl-grey-500">{MIN_PASSWORD_LENGTH} caractères minimum</span>
          </div>

          <PasswordField
            label="Confirmer le nouveau mot de passe"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            disabled={submitting}
          />

          <Button
            type="submit"
            fullWidth
            disabled={submitting || !code.trim() || !newPassword || !confirmPassword}
          >
            {submitting ? 'Modification…' : 'Changer le mot de passe'}
          </Button>

          <button
            type="button"
            onClick={() => {
              setStep('email')
              setError('')
              setInfo('')
            }}
            className="cursor-pointer border-0 bg-transparent p-0 text-left text-sm font-semibold text-kl-teal underline hover:text-kl-teal-dark"
          >
            Utiliser une autre adresse ou renvoyer un code
          </button>
        </form>
      )}

      <Link
        to="/login"
        className="text-sm font-semibold text-kl-teal underline hover:text-kl-teal-dark"
      >
        Retour à la connexion
      </Link>
    </main>
  )
}

export default ForgotPasswordPage
