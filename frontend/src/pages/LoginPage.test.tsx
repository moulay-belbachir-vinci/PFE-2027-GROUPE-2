import { fireEvent, render, screen } from '@testing-library/react'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../App'
import { getAllActivitiesWithSchedules } from '../services/activities'
import { ApiError } from '../services/apiClient'
import { getMe, login } from '../services/auth'
import { setToken } from '../services/tokenStorage'
import type { Role, User } from '../types/auth'
import LoginPage from './LoginPage'

// La vraie App fournit le Context (login, user…) ; seuls les appels réseau sont simulés.
vi.mock('../services/auth')
vi.mock('../services/activities')

const userWithRole = (role: Role): User => ({
  id: '0190a7c2-0000-7000-8000-000000000001',
  first_name: 'Jane',
  last_name: 'Doe',
  email: 'jane@kineline.be',
  role,
})

function renderLogin() {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <App />,
        children: [
          { path: 'login', element: <LoginPage /> },
          { path: 'espace', element: <p>Espace client</p> },
          { path: 'etudiant', element: <p>Espace étudiant</p> },
          { path: 'admin', element: <p>Espace admin</p> },
        ],
      },
    ],
    { initialEntries: ['/login'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const emailInput = () => screen.getByLabelText('Email')
const passwordInput = () => screen.getByLabelText('Mot de passe')
const submitButton = () => screen.getByRole('button', { name: /se connecter|connexion…/i }) as HTMLButtonElement

function fillAndSubmit(email = 'jane@kineline.be', password = 'secret') {
  fireEvent.change(emailInput(), { target: { value: email } })
  fireEvent.change(passwordInput(), { target: { value: password } })
  fireEvent.click(submitButton())
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(getAllActivitiesWithSchedules).mockResolvedValue([])
  })

  it('affiche le formulaire avec le bouton désactivé tant que les champs sont vides', () => {
    renderLogin()

    expect(screen.getByRole('heading', { name: 'Connexion' })).toBeTruthy()
    expect((passwordInput() as HTMLInputElement).type).toBe('password')
    expect(submitButton().disabled).toBe(true)

    fireEvent.change(emailInput(), { target: { value: 'jane@kineline.be' } })
    fireEvent.change(passwordInput(), { target: { value: 'secret' } })

    expect(submitButton().disabled).toBe(false)
  })

  it('envoie les identifiants saisis', async () => {
    vi.mocked(login).mockResolvedValue('abc.def.ghi')
    vi.mocked(getMe).mockResolvedValue(userWithRole('client'))
    renderLogin()

    fillAndSubmit('jane@kineline.be', 'secret')

    await screen.findByText('Espace client')
    expect(login).toHaveBeenCalledWith('jane@kineline.be', 'secret')
  })

  it.each([
    ['client', '/espace'],
    ['student', '/etudiant'],
    ['admin', '/admin'],
  ] as const)('redirige un %s vers %s après la connexion', async (role, path) => {
    vi.mocked(login).mockResolvedValue('abc.def.ghi')
    vi.mocked(getMe).mockResolvedValue(userWithRole(role))
    const router = renderLogin()

    fillAndSubmit()

    await vi.waitFor(() => expect(router.state.location.pathname).toBe(path))
  })

  it('affiche « Identifiants incorrects » sur un 401 et reste sur la page', async () => {
    vi.mocked(login).mockRejectedValue(new ApiError(401, 'unauthorized', 'Email ou mot de passe incorrect'))
    const router = renderLogin()

    fillAndSubmit('jane@kineline.be', 'faux')

    expect((await screen.findByRole('alert')).textContent).toBe('Identifiants incorrects.')
    expect(router.state.location.pathname).toBe('/login')
    // la saisie est gardée pour corriger sans tout retaper
    expect((emailInput() as HTMLInputElement).value).toBe('jane@kineline.be')
  })

  it('affiche un message générique sur une autre erreur', async () => {
    vi.mocked(login).mockRejectedValue(new ApiError(500, 'internal_error', 'Erreur interne'))
    renderLogin()

    fillAndSubmit()

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Connexion impossible pour le moment, réessayez plus tard.',
    )
  })

  it('désactive le formulaire pendant la connexion', async () => {
    // une promesse qui ne se termine jamais : la connexion reste « en cours »
    vi.mocked(login).mockReturnValue(new Promise(() => {}))
    renderLogin()

    fillAndSubmit()

    expect(await screen.findByRole('button', { name: 'Connexion…' })).toBeTruthy()
    expect(submitButton().disabled).toBe(true)
    expect((emailInput() as HTMLInputElement).disabled).toBe(true)
  })

  it("redirige directement si l'utilisateur est déjà connecté", async () => {
    setToken('abc.def.ghi')
    vi.mocked(getMe).mockResolvedValue(userWithRole('admin'))

    renderLogin()

    expect(await screen.findByText('Espace admin')).toBeTruthy()
  })
})
