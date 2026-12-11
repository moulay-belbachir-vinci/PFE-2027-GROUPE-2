import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getClients } from '../services/users'
import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { UserAccount } from '../types/auth'
import ClientsPage from './ClientsPage'

// seul l'appel réseau est simulé
vi.mock('../services/users')

const client = (id: number, first_name: string, last_name: string, email: string, birth_date: string): UserAccount => ({
  id: `0190a7c2-0000-7000-8000-0000000002${id}0`,
  first_name,
  last_name,
  email,
  birth_date,
  role: 'client',
})

const CLIENTS = [
  client(1, 'Marc', 'Dupont', 'marc@exemple.be', '1985-03-09'),
  client(2, 'Élodie', 'Martin', 'elodie.martin@exemple.be', '2001-12-31'),
]

function renderPage() {
  return renderWithContext([{ path: 'clients', element: <ClientsPage /> }], {
    context: { user: userWithRole('student') },
    initialPath: '/clients',
  })
}

/** Les noms affichés dans le tableau, dans l'ordre. */
const shownNames = () =>
  screen
    .getAllByRole('row')
    .slice(1) // la première ligne est l'en-tête
    .map((row) => within(row).getAllByRole('cell')[0].firstElementChild?.textContent)

const search = (text: string) => fireEvent.change(screen.getByLabelText('Rechercher'), { target: { value: text } })

describe('ClientsPage', () => {
  beforeEach(() => {
    vi.mocked(getClients).mockReset()
  })

  it('affiche un message pendant le chargement', () => {
    vi.mocked(getClients).mockReturnValue(new Promise(() => {}))

    renderPage()

    expect(screen.getByText('Chargement des clients…')).toBeTruthy()
  })

  it('affiche les clients avec leur email et leur date de naissance', async () => {
    vi.mocked(getClients).mockResolvedValue(CLIENTS)

    renderPage()

    expect(await screen.findByText('Marc Dupont')).toBeTruthy()
    expect(shownNames()).toEqual(['Marc Dupont', 'Élodie Martin'])
    const elodie = screen.getByText('Élodie Martin').closest('tr')!
    expect(within(elodie).getAllByText('elodie.martin@exemple.be').length).toBeGreaterThan(0)
    expect(within(elodie).getByText('31/12/2001')).toBeTruthy()
    expect(screen.getByText('2 clients')).toBeTruthy()
  })

  it('est en lecture seule : aucun champ de rôle', async () => {
    vi.mocked(getClients).mockResolvedValue(CLIENTS)

    renderPage()

    await screen.findByText('Marc Dupont')
    expect(screen.queryAllByRole('combobox')).toHaveLength(0)
  })

  it('filtre par nom ou email, sans tenir compte des accents', async () => {
    vi.mocked(getClients).mockResolvedValue(CLIENTS)
    renderPage()
    await screen.findByText('Marc Dupont')

    search('elodie')

    expect(shownNames()).toEqual(['Élodie Martin'])
    expect(screen.getByText('1 client sur 2')).toBeTruthy()
  })

  it('affiche un message quand rien ne correspond', async () => {
    vi.mocked(getClients).mockResolvedValue(CLIENTS)
    renderPage()
    await screen.findByText('Marc Dupont')

    search('zorro')

    expect(screen.getByText('Aucun client ne correspond à « zorro ».')).toBeTruthy()
  })

  it('affiche un message quand il n’y a aucun client', async () => {
    vi.mocked(getClients).mockResolvedValue([])

    renderPage()

    expect(await screen.findByText('Aucun client.')).toBeTruthy()
    expect(screen.getByText('0 client')).toBeTruthy()
  })

  it('affiche une erreur quand la liste ne peut pas être chargée', async () => {
    vi.mocked(getClients).mockRejectedValue(new Error('réseau'))

    renderPage()

    expect((await screen.findByRole('alert')).textContent).toContain('Impossible de charger les clients')
    expect(screen.queryByRole('table')).toBeNull()
  })
})
