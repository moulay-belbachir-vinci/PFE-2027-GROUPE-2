import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { Role } from '../types/auth'
import type { Context } from '../types/context'
import ProtectedRoute from './ProtectedRoute'

function renderProtected(context: Partial<Context>, minRole?: Role, roles?: readonly Role[]) {
  return renderWithContext(
    [
      {
        path: 'secret',
        element: (
          <ProtectedRoute minRole={minRole} roles={roles}>
            <p>Contenu protégé</p>
          </ProtectedRoute>
        ),
      },
      { path: 'login', element: <p>Page de connexion</p> },
    ],
    { context, initialPath: '/secret' },
  )
}

describe('ProtectedRoute', () => {
  it("n'affiche rien pendant le chargement de la session", () => {
    const { router } = renderProtected({ authLoading: true })

    expect(screen.queryByText('Contenu protégé')).toBeNull()
    expect(router.state.location.pathname).toBe('/secret')
  })

  it('redirige vers /login quand personne n’est connecté', async () => {
    const { router } = renderProtected({ user: null })

    expect(await screen.findByText('Page de connexion')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
    // la page demandée est gardée pour y revenir après la connexion
    expect(router.state.location.state).toEqual({ from: '/secret' })
  })

  it('affiche la page quand le rôle suffit', () => {
    renderProtected({ user: userWithRole('student') }, 'student')

    expect(screen.getByText('Contenu protégé')).toBeTruthy()
  })

  it('accepte un rôle plus élevé que le minimum', () => {
    renderProtected({ user: userWithRole('admin') }, 'student')

    expect(screen.getByText('Contenu protégé')).toBeTruthy()
  })

  it("demande seulement d'être connecté par défaut", () => {
    renderProtected({ user: userWithRole('client') })

    expect(screen.getByText('Contenu protégé')).toBeTruthy()
  })

  it.each(['student', 'admin'] as const)('refuse un %s sur une page réservée aux clients', (role) => {
    renderProtected({ user: userWithRole(role) }, undefined, ['client'])

    expect(screen.getByRole('heading', { name: 'Accès refusé' })).toBeTruthy()
    expect(screen.queryByText('Contenu protégé')).toBeNull()
  })

  it('accepte un client sur une page réservée aux clients', () => {
    renderProtected({ user: userWithRole('client') }, undefined, ['client'])

    expect(screen.getByText('Contenu protégé')).toBeTruthy()
  })

  it('affiche la page 403 sans changer d’URL quand le rôle ne suffit pas', () => {
    const { router } = renderProtected({ user: userWithRole('client') }, 'admin')

    expect(screen.getByRole('heading', { name: 'Accès refusé' })).toBeTruthy()
    expect(screen.queryByText('Contenu protégé')).toBeNull()
    expect(router.state.location.pathname).toBe('/secret')
  })

  it('transmet les rôles autorisés à /login pour éviter une 403 si un autre rôle se connecte', async () => {
    const { router } = renderProtected({ user: null }, undefined, ['client'])

    expect(await screen.findByText('Page de connexion')).toBeTruthy()
    expect(router.state.location.state).toEqual({ from: '/secret', roles: ['client'] })
  })
})
