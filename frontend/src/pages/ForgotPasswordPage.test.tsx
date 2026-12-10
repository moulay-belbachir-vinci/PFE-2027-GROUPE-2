import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '../services/apiClient'
import { forgotPassword, resetPassword } from '../services/auth'
import { renderWithContext } from '../test/renderWithContext'
import ForgotPasswordPage from './ForgotPasswordPage'

vi.mock('../services/auth')

describe('ForgotPasswordPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('envoie un code par email puis permet de réinitialiser le mot de passe et redirige vers /login', async () => {
    vi.mocked(forgotPassword).mockResolvedValue({
      message: 'Si un compte existe avec cet e-mail, un code de vérification vient d\'être envoyé.',
    })
    vi.mocked(resetPassword).mockResolvedValue({
      message: 'Mot de passe modifié avec succès.',
    })

    const { router } = renderWithContext(
      [
        { path: 'mot-de-passe-oublie', element: <ForgotPasswordPage /> },
        { path: 'login', element: <p>Page connexion</p> },
      ],
      { initialPath: '/mot-de-passe-oublie' },
    )

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'jawadtemsa@gmail.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer le code' }))

    await waitFor(() => {
      expect(forgotPassword).toHaveBeenCalledWith('jawadtemsa@gmail.com')
    })

    expect(await screen.findByLabelText('Code de vérification')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Code de vérification'), {
      target: { value: '123456' },
    })
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.change(screen.getByLabelText('Confirmer le nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Changer le mot de passe' }))

    await waitFor(() => {
      expect(resetPassword).toHaveBeenCalledWith(
        'jawadtemsa@gmail.com',
        '123456',
        'nouveau_secret_123',
      )
      expect(router.state.location.pathname).toBe('/login')
    })
  })

  it('affiche une erreur si le code est invalide ou expiré', async () => {
    vi.mocked(forgotPassword).mockResolvedValue({ message: 'Code envoyé.' })
    vi.mocked(resetPassword).mockRejectedValue(
      new ApiError(400, 'bad_request', 'Code invalide ou expiré'),
    )

    renderWithContext(
      [{ path: 'mot-de-passe-oublie', element: <ForgotPasswordPage /> }],
      { initialPath: '/mot-de-passe-oublie' },
    )

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'jawadtemsa@gmail.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer le code' }))

    fireEvent.change(await screen.findByLabelText('Code de vérification'), {
      target: { value: '000000' },
    })
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.change(screen.getByLabelText('Confirmer le nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Changer le mot de passe' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Code invalide ou expiré')
  })
})
