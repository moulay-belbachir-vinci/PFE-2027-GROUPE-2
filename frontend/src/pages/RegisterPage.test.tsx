import { fireEvent, render, screen } from '@testing-library/react'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../App'
import { getAllActivitiesWithSchedules } from '../services/activities'
import { ApiError } from '../services/apiClient'
import { register, resendVerification } from '../services/auth'
import RegisterPage from './RegisterPage'

vi.mock('../services/auth')
vi.mock('../services/activities')

function renderRegister() {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <App />,
        children: [
          { path: 'inscription', element: <RegisterPage /> },
          { path: 'login', element: <p>Connexion</p> },
        ],
      },
    ],
    { initialEntries: ['/inscription'] },
  )
  render(<RouterProvider router={router} />)
}

function fillForm({ password = 'motdepasse', confirm = 'motdepasse' } = {}) {
  fireEvent.change(screen.getByLabelText('Prénom'), { target: { value: 'Jane' } })
  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Doe' } })
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'jane@kineline.be' } })
  fireEvent.change(screen.getByLabelText('Date de naissance'), { target: { value: '2000-01-01' } })
  fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: password } })
  fireEvent.change(screen.getByLabelText('Confirmer le mot de passe'), { target: { value: confirm } })
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: /créer mon compte/i }))

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(getAllActivitiesWithSchedules).mockResolvedValue([])
  })

  it('envoie le formulaire puis demande de vérifier ses e-mails', async () => {
    vi.mocked(register).mockResolvedValue({ message: 'Compte créé.' })
    renderRegister()

    fillForm()
    submit()

    await screen.findByRole('heading', { name: 'Vérifiez vos e-mails' })
    expect(register).toHaveBeenCalledWith({
      first_name: 'Jane',
      last_name: 'Doe',
      email: 'jane@kineline.be',
      birth_date: '2000-01-01',
      password: 'motdepasse',
    })
  })

  it('refuse deux mots de passe différents sans appeler l’API', async () => {
    renderRegister()

    fillForm({ confirm: 'autrechose' })
    submit()

    expect((await screen.findByRole('alert')).textContent).toMatch(/ne correspondent pas/)
    expect(register).not.toHaveBeenCalled()
  })

  it('refuse un mot de passe trop court', async () => {
    renderRegister()

    fillForm({ password: 'court', confirm: 'court' })
    submit()

    expect((await screen.findByRole('alert')).textContent).toMatch(/au moins 8 caractères/)
    expect(register).not.toHaveBeenCalled()
  })

  it('affiche le message du backend quand l’email est déjà utilisé', async () => {
    vi.mocked(register).mockRejectedValue(
      new ApiError(409, 'conflict', 'Un compte existe déjà avec cet email'),
    )
    renderRegister()

    fillForm()
    submit()

    expect((await screen.findByRole('alert')).textContent).toBe('Un compte existe déjà avec cet email')
  })

  it('permet de renvoyer l’e-mail de confirmation', async () => {
    vi.mocked(register).mockResolvedValue({ message: 'Compte créé.' })
    vi.mocked(resendVerification).mockResolvedValue({ message: 'Nouveau lien envoyé.' })
    renderRegister()

    fillForm()
    submit()
    fireEvent.click(await screen.findByRole('button', { name: /renvoyer/i }))

    await screen.findByText('Nouveau lien envoyé.')
    expect(resendVerification).toHaveBeenCalledWith('jane@kineline.be')
  })
})
