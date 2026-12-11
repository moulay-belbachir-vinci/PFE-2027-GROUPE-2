import { render, screen } from '@testing-library/react'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '../services/apiClient'
import { verifyEmail } from '../services/auth'
import VerifyEmailPage from './VerifyEmailPage'

vi.mock('../services/auth')

function renderAt(url: string) {
  const router = createMemoryRouter([{ path: '/confirmer-email', element: <VerifyEmailPage /> }], {
    initialEntries: [url],
  })
  render(<RouterProvider router={router} />)
}

describe('VerifyEmailPage', () => {
  beforeEach(() => vi.resetAllMocks())

  it('envoie le jeton du lien et affiche la réussite', async () => {
    vi.mocked(verifyEmail).mockResolvedValue({ message: 'Adresse e-mail confirmée.' })

    renderAt('/confirmer-email?token=abc123')

    await screen.findByText('Adresse e-mail confirmée.')
    expect(verifyEmail).toHaveBeenCalledWith('abc123')
    expect(verifyEmail).toHaveBeenCalledTimes(1)
  })

  it('affiche l’erreur du backend quand le lien est expiré', async () => {
    vi.mocked(verifyEmail).mockRejectedValue(
      new ApiError(400, 'bad_request', 'Lien de confirmation invalide ou expiré'),
    )

    renderAt('/confirmer-email?token=vieux')

    expect((await screen.findByRole('alert')).textContent).toBe('Lien de confirmation invalide ou expiré')
  })

  it('n’appelle pas l’API sans jeton', () => {
    renderAt('/confirmer-email')

    expect(screen.getByRole('alert').textContent).toBe('Lien de confirmation incomplet.')
    expect(verifyEmail).not.toHaveBeenCalled()
  })
})
