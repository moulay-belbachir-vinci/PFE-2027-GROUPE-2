import { useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'

import { Button, PasswordField } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import { changePassword } from '../services/auth'
import type { Context } from '../types/context'
import { MIN_PASSWORD_LENGTH } from '../utils/password'

const ClientSpacePage = () => {
  const { user } = useOutletContext<Context>()

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`Le nouveau mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`)
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Les deux nouveaux mots de passe ne correspondent pas.')
      return
    }

    setSubmitting(true)
    try {
      const response = await changePassword(currentPassword, newPassword)
      setSuccess(response.message)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Impossible de modifier le mot de passe pour le moment.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="mx-auto flex max-w-(--container-kl) flex-col gap-10 px-6 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl">Mon espace</h1>
        <p className="m-0">Bonjour {user?.first_name}, bienvenue dans votre espace client.</p>
      </div>

      <section className="max-w-lg border-l-4 border-kl-teal bg-kl-grey-100 p-6">
        <h2 className="mt-0 mb-2 text-2xl">Changer mon mot de passe</h2>
        <p className="mt-0 mb-6 text-sm text-kl-grey-500">
          Vous êtes connecté : modifiez votre mot de passe directement sans vérification par e-mail.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          {error && (
            <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
              {error}
            </p>
          )}
          {success && (
            <p className="m-0 border-l-6 border-kl-teal bg-white px-4 py-3 font-medium text-kl-teal">
              {success}
            </p>
          )}

          <PasswordField
            label="Mot de passe actuel"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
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
            disabled={submitting || !currentPassword || !newPassword || !confirmPassword}
          >
            {submitting ? 'Enregistrement…' : 'Enregistrer le nouveau mot de passe'}
          </Button>
        </form>
      </section>
    </main>
  )
}

export default ClientSpacePage
