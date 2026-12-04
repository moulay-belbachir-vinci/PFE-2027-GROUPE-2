import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getUsers } from '../services/users'
import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { Role, UserAccount } from '../types/auth'
import AdminUsersPage from './AdminUsersPage'

// seul l'appel réseau est simulé
vi.mock('../services/users')

const account = (id: number, first_name: string, last_name: string, email: string, role: Role): UserAccount => ({
  id: `0190a7c2-0000-7000-8000-00000000000${id}`,
  first_name,
  last_name,
  email,
  birth_date: '2000-01-01',
  role,
})

const ACCOUNTS = [
  account(1, 'Jane', 'Doe', 'jane@kineline.be', 'admin'),
  account(2, 'Élodie', 'Martin', 'elodie.martin@exemple.be', 'student'),
  account(3, 'Marc', 'Dupont', 'marc@exemple.be', 'client'),
]

function renderPage() {
  return renderWithContext([{ path: 'admin/utilisateurs', element: <AdminUsersPage /> }], {
    context: { user: userWithRole('admin') },
    initialPath: '/admin/utilisateurs',
  })
}

/** Les noms affichés dans le tableau, dans l'ordre. */
const shownNames = () =>
  screen
    .getAllByRole('row')
    .slice(1) // la première ligne est l'en-tête
    .map((row) => within(row).getAllByRole('cell')[0].textContent)

const search = (text: string) => fireEvent.change(screen.getByLabelText('Rechercher'), { target: { value: text } })

describe('AdminUsersPage', () => {
  beforeEach(() => {
    vi.mocked(getUsers).mockReset()
  })

  it('affiche un message pendant le chargement', () => {
    vi.mocked(getUsers).mockReturnValue(new Promise(() => {})) // ne répond jamais

    renderPage()

    expect(screen.getByText('Chargement des comptes…')).toBeTruthy()
  })

  it('affiche tous les comptes avec leur email et leur rôle', async () => {
    vi.mocked(getUsers).mockResolvedValue(ACCOUNTS)

    renderPage()

    expect(await screen.findByText('Jane Doe')).toBeTruthy()
    expect(shownNames()).toEqual(['Jane Doe', 'Élodie Martin', 'Marc Dupont'])
    const marc = screen.getByText('Marc Dupont').closest('tr')!
    expect(within(marc).getByText('marc@exemple.be')).toBeTruthy()
    expect(within(marc).getByText('Client')).toBeTruthy()
    expect(within(screen.getByText('Élodie Martin').closest('tr')!).getByText('Étudiant')).toBeTruthy()
    expect(screen.getByText('3 comptes')).toBeTruthy()
    expect(screen.queryByText('Chargement des comptes…')).toBeNull()
  })

  it("affiche une erreur quand la liste ne peut pas être chargée", async () => {
    vi.mocked(getUsers).mockRejectedValue(new Error('réseau'))

    renderPage()

    expect((await screen.findByRole('alert')).textContent).toContain('Impossible de charger les comptes')
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('affiche un message quand il n’y a aucun compte', async () => {
    vi.mocked(getUsers).mockResolvedValue([])

    renderPage()

    expect(await screen.findByText('Aucun compte.')).toBeTruthy()
  })

  describe('recherche', () => {
    beforeEach(() => {
      vi.mocked(getUsers).mockResolvedValue(ACCOUNTS)
    })

    it.each([
      ['le prénom', 'marc', ['Marc Dupont']],
      ['le nom', 'DUPONT', ['Marc Dupont']],
      ["l'email", 'exemple.be', ['Élodie Martin', 'Marc Dupont']],
      ['sans tenir compte des accents', 'elodie', ['Élodie Martin']],
      ['avec des accents en trop', 'Mârtin', ['Élodie Martin']],
      ['plusieurs mots (dans n’importe quel ordre)', 'doe jane', ['Jane Doe']],
    ])('filtre sur %s', async (_, text, expected) => {
      renderPage()
      await screen.findByText('Jane Doe')

      search(text)

      expect(shownNames()).toEqual(expected)
    })

    it('affiche le nombre de comptes trouvés', async () => {
      renderPage()
      await screen.findByText('Jane Doe')

      search('exemple')

      expect(screen.getByText('2 comptes sur 3')).toBeTruthy()
    })

    it('affiche un message quand rien ne correspond', async () => {
      renderPage()
      await screen.findByText('Jane Doe')

      search('  zorro ')

      expect(screen.getByText('Aucun compte ne correspond à « zorro ».')).toBeTruthy()
      expect(screen.queryByRole('table')).toBeNull()
    })

    it('réaffiche tout quand la recherche est vidée', async () => {
      renderPage()
      await screen.findByText('Jane Doe')

      search('marc')
      search('')

      expect(shownNames()).toHaveLength(3)
    })
  })
})
