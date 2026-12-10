import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { Role } from '../types/auth'
import ClosurePage from './ClosurePage'

const renderClosures = (role: Role | null, initialPath = '/closure', onClosureAdd = vi.fn()) =>
  renderWithContext([{ path: 'closure', element: <ClosurePage /> }], {
    context: { user: role ? userWithRole(role) : null, onClosureAdd },
    initialPath,
  })

describe('ClosurePage', () => {
  it("l'admin ouvre la popup « Ajouter une fermeture » sans changer de page", () => {
    const { router } = renderClosures('admin')

    fireEvent.click(screen.getByRole('button', { name: /Ajouter une fermeture/ }))

    expect(screen.getByRole('dialog', { name: 'Ajouter une fermeture' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/closure')
    expect(router.state.location.search).toBe('?fermeture=')
  })

  it('envoie la fermeture saisie', async () => {
    const onClosureAdd = vi.fn().mockResolvedValue(undefined)
    renderClosures('admin', '/closure?fermeture', onClosureAdd)

    fireEvent.change(screen.getByLabelText(/Date de début/), { target: { value: '2027-03-01' } })
    fireEvent.change(screen.getByLabelText(/Date de fin/), { target: { value: '2027-03-05' } })
    fireEvent.change(screen.getByLabelText(/MOTIF/), { target: { value: 'Travaux' } })
    fireEvent.click(screen.getByRole('button', { name: 'Créer' }))

    await waitFor(() =>
      expect(onClosureAdd).toHaveBeenCalledWith({ start_date: '2027-03-01', end_date: '2027-03-05', reason: 'Travaux' }),
    )
  })

  it("« Annuler » ferme la popup et retire ?fermeture de l'adresse", () => {
    const { router } = renderClosures('admin', '/closure?fermeture')

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(router.state.location.search).toBe('')
  })

  it.each(['client', 'student', null] as const)('ne montre ni le bouton ni la popup à un %s', (role) => {
    renderClosures(role, '/closure?fermeture')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: /Ajouter une fermeture/ })).toBeNull()
  })
})
