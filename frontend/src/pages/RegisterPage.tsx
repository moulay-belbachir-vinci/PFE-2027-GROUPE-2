import { useState, type FormEvent } from 'react'
import { Link, Navigate, useOutletContext } from 'react-router-dom'

import { Button, PasswordField, TextField } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import { register, resendVerification } from '../services/auth'
import type { Context } from '../types/context'
import { MIN_PASSWORD_LENGTH } from '../utils/password'

/** Date du jour au format AAAA-MM-JJ (attribut `max` du champ date de naissance). */
const today = () => new Date().toISOString().slice(0, 10)

/**
 * Inscription d'un client. Après l'envoi, le compte existe mais n'est pas encore actif :
 * le client doit cliquer sur le lien reçu par e-mail (page /confirmer-email).
 */
const RegisterPage = () => {
  const { user, authLoading } = useOutletContext<Context>()

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // true une fois le compte créé : on remplace le formulaire par « vérifiez vos e-mails »
  const [registered, setRegistered] = useState(false)

  if (user) return <Navigate to="/" replace />
  if (authLoading) return null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`)
      return
    }
    if (password !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.')
      return
    }

    setSubmitting(true)
    try {
      const response = await register({
        first_name: firstName,
        last_name: lastName,
        email,
        birth_date: birthDate,
        password,
      })
      setInfo(response.message)
      setRegistered(true)
    } catch (err) {
      setError(
        err instanceof ApiError && (err.status === 409 || err.status === 422)
          ? err.message
          : 'Inscription impossible pour le moment, réessayez plus tard.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleResend = async () => {
    setError('')
    setSubmitting(true)
    try {
      const response = await resendVerification(email)
      setInfo(response.message)
    } catch {
      setError("Impossible de renvoyer l'e-mail pour le moment, réessayez plus tard.")
    } finally {
      setSubmitting(false)
    }
  }

  const canSubmit =
    firstName.trim() && lastName.trim() && email.trim() && birthDate && password && confirmPassword

  return (
    <main className="mx-auto flex max-w-md flex-col gap-8 px-6 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl">{registered ? 'Vérifiez vos e-mails' : 'Inscription'}</h1>
        {!registered && (
          <p className="m-0 text-sm text-kl-grey-500">
            Créez votre compte client pour réserver vos séances et gérer vos abonnements.
          </p>
        )}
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

      {registered ? (
        <div className="flex flex-col gap-4">
          <p className="m-0">
            Un lien de confirmation a été envoyé à <strong>{email}</strong>. Il est valable 24 heures.
          </p>
          <button
            type="button"
            onClick={handleResend}
            disabled={submitting}
            className="cursor-pointer border-0 bg-transparent p-0 text-left text-sm font-semibold text-kl-teal underline hover:text-kl-teal-dark disabled:opacity-45"
          >
            {submitting ? 'Envoi…' : "Je n'ai rien reçu : renvoyer l'e-mail"}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <TextField
              label="Prénom"
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              maxLength={100}
              required
              disabled={submitting}
            />
            <TextField
              label="Nom"
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              maxLength={100}
              required
              disabled={submitting}
            />
          </div>

          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={submitting}
          />

          <TextField
            label="Date de naissance"
            type="date"
            autoComplete="bday"
            min="1900-01-01"
            max={today()}
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            required
            disabled={submitting}
          />

          <div className="flex flex-col gap-1">
            <PasswordField
              label="Mot de passe"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={submitting}
            />
            <span className="text-xs text-kl-grey-500">{MIN_PASSWORD_LENGTH} caractères minimum</span>
          </div>

          <PasswordField
            label="Confirmer le mot de passe"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            disabled={submitting}
          />

          <Button type="submit" fullWidth disabled={submitting || !canSubmit}>
            {submitting ? 'Création du compte…' : 'Créer mon compte'}
          </Button>
        </form>
      )}

      <p className="m-0 text-center text-sm">
        Déjà un compte ?{' '}
        <Link to="/login" className="font-semibold text-kl-teal underline hover:text-kl-teal-dark">
          Se connecter
        </Link>
      </p>
    </main>
  )
}

export default RegisterPage
