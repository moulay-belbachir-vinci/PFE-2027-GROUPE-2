import { useState, type FormEvent } from 'react'

import { Button, PasswordField } from './kineline'
import { ApiError } from '../services/apiClient'
import { changePassword } from '../services/auth'
import { MIN_PASSWORD_LENGTH } from '../utils/password'

/**
 * Formulaire « changer mon mot de passe » de l'utilisateur connecté (PATCH /api/auth/password).
 * Pas de code par e-mail : le mot de passe actuel suffit à prouver que c'est bien lui.
 */
const ChangePasswordForm = () => {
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
      setError(err instanceof ApiError ? err.message : 'Impossible de modifier le mot de passe pour le moment.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-label="Changer mon mot de passe" className="flex flex-col gap-5">
      {error && (
        <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="m-0 border-l-6 border-kl-teal bg-white px-4 py-3 font-medium text-kl-teal">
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

      <Button type="submit" disabled={submitting || !currentPassword || !newPassword || !confirmPassword}>
        {submitting ? 'Enregistrement…' : 'Enregistrer le nouveau mot de passe'}
      </Button>
    </form>
  )
}

export default ChangePasswordForm
