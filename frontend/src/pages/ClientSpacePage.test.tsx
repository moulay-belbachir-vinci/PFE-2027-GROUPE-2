import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '../services/apiClient'
import { changePassword } from '../services/auth'
import { renderWithContext, userWithRole } from '../test/renderWithContext'
import ClientSpacePage from './ClientSpacePage'

vi.mock('../services/auth')

describe('ClientSpacePage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('permet au client connecté de modifier son mot de passe sans code email', async () => {
    vi.mocked(changePassword).mockResolvedValue({
      message: 'Mot de passe modifié avec succès.',
    })

    renderWithContext([{ path: 'espace', element: <ClientSpacePage /> }], {
      initialPath: '/espace',
      context: { user: userWithRole('client') },
    })

    fireEvent.change(screen.getByLabelText('Mot de passe actuel'), {
      target: { value: 'ancien_secret' },
    })
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.change(screen.getByLabelText('Confirmer le nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }))

    await waitFor(() => {
      expect(changePassword).toHaveBeenCalledWith('ancien_secret', 'nouveau_secret_123')
    })

    expect(await screen.findByText('Mot de passe modifié avec succès.')).toBeTruthy()
  })

  it('refuse si la confirmation ne correspond pas', async () => {
    renderWithContext([{ path: 'espace', element: <ClientSpacePage /> }], {
      initialPath: '/espace',
      context: { user: userWithRole('client') },
    })

    fireEvent.change(screen.getByLabelText('Mot de passe actuel'), {
      target: { value: 'ancien_secret' },
    })
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.change(screen.getByLabelText('Confirmer le nouveau mot de passe'), {
      target: { value: 'autre_secret_456' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Les deux nouveaux mots de passe ne correspondent pas.',
    )
    expect(changePassword).not.toHaveBeenCalled()
  })

  it('affiche l’erreur de l’API si le mot de passe actuel est incorrect', async () => {
    vi.mocked(changePassword).mockRejectedValue(
      new ApiError(400, 'bad_request', 'Mot de passe actuel incorrect'),
    )

    renderWithContext([{ path: 'espace', element: <ClientSpacePage /> }], {
      initialPath: '/espace',
      context: { user: userWithRole('client') },
    })

    fireEvent.change(screen.getByLabelText('Mot de passe actuel'), {
      target: { value: 'mauvais' },
    })
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.change(screen.getByLabelText('Confirmer le nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Mot de passe actuel incorrect')
  })
})
