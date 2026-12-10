import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ProtectedRoute from '../components/ProtectedRoute'
import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { Role, User } from '../types/auth'
import ProfilePage from './ProfilePage'

/** `fetch` qui répond toujours `status` + `body` (une seule requête : PATCH /api/auth/password). */
function mockFetch(body: unknown, status = 200) {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const renderPage = (user: User | null = userWithRole('client')) =>
  renderWithContext(
    [
      { path: 'profil', element: <ProtectedRoute><ProfilePage /></ProtectedRoute> },
      { path: 'login', element: <p>Page de connexion</p> },
    ],
    { context: { user }, initialPath: '/profil' },
  )

/** Remplit les trois champs du formulaire puis l'envoie. */
function submitPasswords(current: string, next: string, confirm = next) {
  const form = screen.getByRole('form', { name: 'Changer mon mot de passe' })
  fireEvent.change(within(form).getByLabelText('Mot de passe actuel'), { target: { value: current } })
  fireEvent.change(within(form).getByLabelText('Nouveau mot de passe'), { target: { value: next } })
  fireEvent.change(within(form).getByLabelText('Confirmer le nouveau mot de passe'), { target: { value: confirm } })
  fireEvent.click(within(form).getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }))
}

describe('ProfilePage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each(['client', 'student', 'admin'] as const)('affiche les infos du compte d’un %s', (role: Role) => {
    renderPage(userWithRole(role))

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Mon profil')
    expect((screen.getByLabelText('Prénom') as HTMLInputElement).value).toBe('Jane')
    expect((screen.getByLabelText('Nom') as HTMLInputElement).value).toBe('Doe')
    expect((screen.getByLabelText('Adresse e-mail') as HTMLInputElement).value).toBe('jane@kineline.be')
    expect((screen.getByLabelText('Rôle') as HTMLInputElement).value).toBe(
      { client: 'Client', student: 'Étudiant', admin: 'Admin' }[role],
    )
    // en lecture seule : la page ne modifie que le mot de passe
    expect((screen.getByLabelText('Adresse e-mail') as HTMLInputElement).readOnly).toBe(true)
    // le rôle est grisé : il ne dépend pas de l'utilisateur
    expect((screen.getByLabelText('Rôle') as HTMLInputElement).disabled).toBe(true)
  })

  it('renvoie vers la connexion si personne n’est connecté', () => {
    const { router } = renderPage(null)

    expect(router.state.location.pathname).toBe('/login')
  })

  it('modifie le mot de passe sans code e-mail', async () => {
    const fetchMock = mockFetch({ message: 'Mot de passe modifié avec succès.' })
    renderPage()

    submitPasswords('ancien_secret', 'nouveau_secret_123')

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/auth/password',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ current_password: 'ancien_secret', new_password: 'nouveau_secret_123' }),
        }),
      )
    })
    expect((await screen.findByRole('status')).textContent).toBe('Mot de passe modifié avec succès.')
    // le formulaire est vidé après le succès
    expect((screen.getByLabelText('Mot de passe actuel') as HTMLInputElement).value).toBe('')
  })

  it('refuse un nouveau mot de passe trop court sans appeler l’API', async () => {
    const fetchMock = mockFetch({})
    renderPage()

    submitPasswords('ancien_secret', 'court')

    expect((await screen.findByRole('alert')).textContent).toMatch(/au moins \d+ caractères/)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('refuse si la confirmation ne correspond pas', async () => {
    const fetchMock = mockFetch({})
    renderPage()

    submitPasswords('ancien_secret', 'nouveau_secret_123', 'autre_secret_456')

    expect((await screen.findByRole('alert')).textContent).toBe('Les deux nouveaux mots de passe ne correspondent pas.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('affiche l’erreur de l’API si le mot de passe actuel est incorrect', async () => {
    mockFetch({ code: 'bad_request', message: 'Mot de passe actuel incorrect' }, 400)
    renderPage()

    submitPasswords('mauvais', 'nouveau_secret_123')

    expect((await screen.findByRole('alert')).textContent).toBe('Mot de passe actuel incorrect')
  })
})
