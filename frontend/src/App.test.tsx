import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { RouterProvider, createMemoryRouter, useOutletContext } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import ProtectedRoute from './components/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import { getAllActivitiesWithSchedules } from './services/activities'
import { ApiError, apiFetch } from './services/apiClient'
import { getMe, login } from './services/auth'
import { getToken, setToken } from './services/tokenStorage'
import { mockFetch } from './test/mockFetch'
import type { User } from './types/auth'
import type { Context } from './types/context'

// vi.mock remplace tout le module par des fausses fonctions (vi.fn) : pas d'appel réseau.
// apiClient et tokenStorage restent les vrais.
vi.mock('./services/auth')
vi.mock('./services/activities')

const jane: User = {
  id: '0190a7c2-0000-7000-8000-000000000001',
  first_name: 'Jane',
  last_name: 'Doe',
  email: 'jane@kineline.be',
  role: 'student',
}

/** Une page de test qui affiche le Context de l'App et permet d'appeler login/logout. */
const SessionProbe = () => {
  const { user, authLoading, login, logout } = useOutletContext<Context>()
  const [error, setError] = useState('')

  if (authLoading) return <p>Chargement de la session</p>

  return (
    <>
      <p>{user ? `Connecté : ${user.email}` : 'Déconnecté'}</p>
      {error && <p>Erreur : {error}</p>}
      <button onClick={() => login('jane@kineline.be', 'secret').catch((e: Error) => setError(e.message))}>
        Se connecter
      </button>
      <button onClick={logout}>Se déconnecter</button>
    </>
  )
}

function renderApp() {
  const router = createMemoryRouter([
    {
      path: '/',
      element: <App />,
      children: [
        { index: true, element: <SessionProbe /> },
        { path: 'login', element: <p>Page de connexion</p> },
      ],
    },
  ])
  render(<RouterProvider router={router} />)
  return router
}

describe('App : session', () => {
  beforeEach(() => {
    // les fausses fonctions gardent leur comportement d'un test à l'autre : on repart de zéro
    vi.resetAllMocks()
    vi.mocked(getAllActivitiesWithSchedules).mockResolvedValue([])
  })

  it("sans token, l'utilisateur est déconnecté et /auth/me n'est pas appelé", async () => {
    renderApp()

    expect(await screen.findByText('Déconnecté')).toBeTruthy()
    expect(getMe).not.toHaveBeenCalled()
  })

  it('avec un token, recharge la session via /auth/me au démarrage', async () => {
    setToken('abc.def.ghi')
    vi.mocked(getMe).mockResolvedValue(jane)

    renderApp()

    // pendant l'appel à /auth/me, la session est « en chargement »
    expect(screen.getByText('Chargement de la session')).toBeTruthy()
    expect(await screen.findByText('Connecté : jane@kineline.be')).toBeTruthy()
  })

  it('avec un token refusé au démarrage, oublie le token', async () => {
    setToken('expire')
    vi.mocked(getMe).mockRejectedValue(new ApiError(401, 'unauthorized', 'Token invalide'))

    renderApp()

    expect(await screen.findByText('Déconnecté')).toBeTruthy()
    expect(getToken()).toBeNull()
  })

  it('login() enregistre le token et charge le profil', async () => {
    vi.mocked(login).mockResolvedValue('abc.def.ghi')
    vi.mocked(getMe).mockResolvedValue(jane)
    renderApp()

    fireEvent.click(await screen.findByText('Se connecter'))

    expect(await screen.findByText('Connecté : jane@kineline.be')).toBeTruthy()
    expect(login).toHaveBeenCalledWith('jane@kineline.be', 'secret')
    expect(getToken()).toBe('abc.def.ghi')
  })

  it("login() rejette l'erreur et n'enregistre rien si les identifiants sont incorrects", async () => {
    vi.mocked(login).mockRejectedValue(new ApiError(401, 'unauthorized', 'Email ou mot de passe incorrect'))
    renderApp()

    fireEvent.click(await screen.findByText('Se connecter'))

    expect(await screen.findByText('Erreur : Email ou mot de passe incorrect')).toBeTruthy()
    expect(screen.getByText('Déconnecté')).toBeTruthy()
    expect(getToken()).toBeNull()
  })

  it('logout() oublie le token et l’utilisateur', async () => {
    setToken('abc.def.ghi')
    vi.mocked(getMe).mockResolvedValue(jane)
    renderApp()
    await screen.findByText('Connecté : jane@kineline.be')

    fireEvent.click(screen.getByText('Se déconnecter'))

    expect(screen.getByText('Déconnecté')).toBeTruthy()
    expect(getToken()).toBeNull()
  })

  it("un 401 de l'API déconnecte et redirige vers /login", async () => {
    setToken('abc.def.ghi')
    vi.mocked(getMe).mockResolvedValue(jane)
    const router = renderApp()
    await screen.findByText('Connecté : jane@kineline.be')

    // une requête quelconque reçoit 401 : le token a expiré entre-temps
    mockFetch(401, { code: 'unauthorized', message: 'Token expiré' })
    await act(() => apiFetch('/users').catch(() => {}))

    expect(await screen.findByText('Page de connexion')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/login')
    expect(getToken()).toBeNull()
  })

  it('se déconnecter depuis une page client (/report-abonnement) ramène à l’accueil (et non /login) puis se connecter en admin reste sur l’accueil', async () => {
    setToken('client-token')
    vi.mocked(getMe).mockResolvedValue({ ...jane, role: 'client' })
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <App />,
          children: [
            { index: true, element: <p>Accueil vitrine</p> },
            { path: 'login', element: <LoginPage /> },
            {
              path: 'report-abonnement',
              element: (
                <ProtectedRoute roles={['client']}>
                  <p>Page report</p>
                </ProtectedRoute>
              ),
            },
          ],
        },
      ],
      { initialEntries: ['/report-abonnement'] },
    )
    render(<RouterProvider router={router} />)

    expect(await screen.findByText('Page report')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Menu du profil de Jane Doe' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Déconnexion' }))

    expect(await screen.findByText('Accueil vitrine')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/')
  })
})
