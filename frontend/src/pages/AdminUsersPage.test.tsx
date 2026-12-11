import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '../services/apiClient'
import { createStaff, getUsers, updateStaffRole } from '../services/users'
import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { Role, User, UserAccount } from '../types/auth'
import AdminUsersPage from './AdminUsersPage'

// seul l'appel réseau est simulé
vi.mock('../services/users')

const account = (id: number, first_name: string, last_name: string, email: string, role: Role): UserAccount => ({
  id: `0190a7c2-0000-7000-8000-0000000001${id}0`, // différent de l'admin connecté de userWithRole
  first_name,
  last_name,
  email,
  birth_date: '2000-01-01',
  role,
})

/** Le personnel : ce que la page affiche par défaut. */
const ACCOUNTS = [
  account(1, 'Jane', 'Doe', 'jane@kineline.be', 'admin'),
  account(2, 'Élodie', 'Martin', 'elodie.martin@exemple.be', 'student'),
  account(3, 'Marc', 'Dupont', 'marc@exemple.be', 'student'),
]

/** Un client : affiché seulement si on coche « Client » dans le filtre. */
const LUCIE = account(4, 'Lucie', 'Bernard', 'lucie@client.be', 'client')

/** Simule le backend : GET /users?roles=… renvoie les comptes des rôles demandés. */
const fakeGetUsers = async (roles?: readonly Role[]) =>
  [...ACCOUNTS, LUCIE].filter((user) => (roles ?? ['student', 'admin']).includes(user.role))

/** Affiche la page, connecté en tant qu'admin (`me`, par défaut un admin absent de la liste). */
function renderPage(me: User = userWithRole('admin')) {
  return renderWithContext([{ path: 'admin/utilisateurs', element: <AdminUsersPage /> }], {
    context: { user: me },
    initialPath: '/admin/utilisateurs',
  })
}

/** Les noms affichés dans le tableau, dans l'ordre. */
const shownNames = () =>
  screen
    .getAllByRole('row')
    .slice(1) // la première ligne est l'en-tête
    .map((row) => within(row).getAllByRole('cell')[0].firstElementChild?.textContent) // le <span> du nom

/** Le select de rôle d'une ligne (son intitulé caché : « Rôle de Marc Dupont »). */
const roleSelect = (name: string) => screen.getByRole('combobox', { name: `Rôle de ${name}` })

/** Ouvre le select de rôle de `name` et choisit `role`. */
function chooseRole(name: string, role: string) {
  fireEvent.click(roleSelect(name))
  fireEvent.click(screen.getByRole('option', { name: role }))
}

/** Les selects de rôle des lignes (sans le filtre « Rôles »). */
const rowRoleSelects = () => screen.queryAllByRole('combobox', { name: /^Rôle de / })

const rolesFilter = () => screen.getByRole('combobox', { name: 'Rôles' })

/** Coche ou décoche `label` dans le filtre des rôles. */
function toggleFilter(label: string) {
  if (rolesFilter().getAttribute('aria-expanded') !== 'true') fireEvent.click(rolesFilter())
  fireEvent.click(screen.getByRole('option', { name: label }))
}

const search = (text: string) => fireEvent.change(screen.getByLabelText('Rechercher'), { target: { value: text } })

describe('AdminUsersPage', () => {
  beforeEach(() => {
    vi.mocked(getUsers).mockReset()
    vi.mocked(updateStaffRole).mockReset()
    vi.mocked(createStaff).mockReset()
  })

  it('affiche un message pendant le chargement', () => {
    vi.mocked(getUsers).mockReturnValue(new Promise(() => {})) // ne répond jamais

    renderPage()

    expect(screen.getByText('Chargement des comptes…')).toBeTruthy()
  })

  it('affiche le personnel par défaut, avec email et rôle', async () => {
    vi.mocked(getUsers).mockImplementation(fakeGetUsers)

    renderPage()

    expect(await screen.findByText('Jane Doe')).toBeTruthy()
    expect(getUsers).toHaveBeenCalledExactlyOnceWith(['student', 'admin'])
    expect(rolesFilter().textContent).toBe('Étudiant, Admin')
    expect(shownNames()).toEqual(['Jane Doe', 'Élodie Martin', 'Marc Dupont'])
    const marc = screen.getByText('Marc Dupont').closest('tr')!
    // l'email est affiché deux fois (sa colonne + sous le nom sur mobile)
    expect(within(marc).getAllByText('marc@exemple.be').length).toBeGreaterThan(0)
    expect(roleSelect('Jane Doe').textContent).toBe('Admin')
    expect(roleSelect('Élodie Martin').textContent).toBe('Étudiant')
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
      vi.mocked(getUsers).mockImplementation(fakeGetUsers)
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
      expect(screen.queryByText('Jane Doe')).toBeNull()
      expect(rowRoleSelects()).toHaveLength(0) // aucune ligne de compte
    })

    it('réaffiche tout quand la recherche est vidée', async () => {
      renderPage()
      await screen.findByText('Jane Doe')

      search('marc')
      search('')

      expect(shownNames()).toHaveLength(3)
    })
  })

  describe('filtre des rôles', () => {
    beforeEach(() => {
      vi.mocked(getUsers).mockImplementation(fakeGetUsers)
    })

    it('affiche aussi les clients quand on coche « Client », avec leur rôle en texte', async () => {
      renderPage()
      await screen.findByText('Jane Doe')

      toggleFilter('Client')

      expect(await screen.findByText('Lucie Bernard')).toBeTruthy()
      expect(getUsers).toHaveBeenLastCalledWith(['client', 'student', 'admin'])
      expect(rolesFilter().textContent).toBe('Tous les rôles')
      expect(screen.getByText('4 comptes')).toBeTruthy()
      // un client n'a pas de select : il ne peut pas devenir étudiant ou admin
      const lucie = screen.getByText('Lucie Bernard').closest('tr')!
      expect(within(lucie).queryByRole('combobox')).toBeNull()
      expect(within(lucie).getByText('Client')).toBeTruthy()
      expect(rowRoleSelects()).toHaveLength(3)
    })

    it('n’affiche que les clients quand seul « Client » est coché', async () => {
      renderPage()
      await screen.findByText('Jane Doe')

      toggleFilter('Client')
      toggleFilter('Étudiant')
      toggleFilter('Admin')

      await vi.waitFor(() => expect(shownNames()).toEqual(['Lucie Bernard']))
      expect(getUsers).toHaveBeenLastCalledWith(['client'])
    })

    it('demande de cocher un rôle quand rien n’est coché, sans appeler le backend', async () => {
      renderPage()
      await screen.findByText('Jane Doe')

      toggleFilter('Étudiant')
      await screen.findByText('Jane Doe') // rechargement avec ['admin']
      toggleFilter('Admin')

      expect(screen.getByText('Cochez au moins un rôle pour afficher des comptes.')).toBeTruthy()
      expect(screen.getByText('0 compte')).toBeTruthy()
      expect(rolesFilter().textContent).toBe('Aucun rôle')
      expect(getUsers).toHaveBeenCalledTimes(2)
    })

    it('ignore une réponse arrivée après un nouveau changement du filtre', async () => {
      let answerSlow: (users: UserAccount[]) => void = () => {}
      vi.mocked(getUsers)
        .mockImplementationOnce(fakeGetUsers) // chargement initial
        .mockImplementationOnce(() => new Promise((resolve) => (answerSlow = resolve))) // + Client : lente
        .mockImplementationOnce(fakeGetUsers) // - Client : rapide
      renderPage()
      await screen.findByText('Jane Doe')

      toggleFilter('Client')
      toggleFilter('Client')
      await screen.findByText('3 comptes')
      answerSlow([LUCIE]) // la vieille réponse arrive enfin

      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(screen.queryByText('Lucie Bernard')).toBeNull()
      expect(shownNames()).toEqual(['Jane Doe', 'Élodie Martin', 'Marc Dupont'])
    })
  })

  describe('changement de rôle', () => {
    beforeEach(() => {
      vi.mocked(getUsers).mockImplementation(fakeGetUsers)
    })

    it('envoie le nouveau rôle et met la ligne à jour', async () => {
      vi.mocked(updateStaffRole).mockResolvedValue({ ...ACCOUNTS[2], role: 'admin' })
      renderPage()
      await screen.findByText('Marc Dupont')

      chooseRole('Marc Dupont', 'Admin')

      expect(updateStaffRole).toHaveBeenCalledExactlyOnceWith(ACCOUNTS[2].id, 'admin')
      expect((await screen.findByRole('status')).textContent).toBe('Rôle de Marc Dupont changé en Admin.')
      expect(roleSelect('Marc Dupont').textContent).toBe('Admin')
    })

    it("bloque le select pendant l'envoi et garde l'ancien rôle", async () => {
      vi.mocked(updateStaffRole).mockReturnValue(new Promise(() => {})) // ne répond jamais
      renderPage()
      await screen.findByText('Marc Dupont')

      chooseRole('Marc Dupont', 'Admin')

      expect(roleSelect('Marc Dupont').getAttribute('aria-disabled')).toBe('true')
      expect(roleSelect('Marc Dupont').textContent).toBe('Étudiant')
      // les autres lignes restent utilisables
      expect(roleSelect('Élodie Martin').getAttribute('aria-disabled')).toBeNull()
    })

    it.each([
      [new ApiError(403, 'forbidden', 'Refusé'), 'Vous ne pouvez pas modifier ce rôle.'],
      [new ApiError(404, 'not_found', 'Introuvable'), "Ce compte n'existe plus."],
      [new Error('réseau'), 'Changement impossible pour le moment, réessayez plus tard.'],
    ])('affiche une erreur sur la ligne et garde l’ancien rôle (%s)', async (error, message) => {
      vi.mocked(updateStaffRole).mockRejectedValue(error)
      renderPage()
      await screen.findByText('Marc Dupont')

      chooseRole('Marc Dupont', 'Admin')

      const errorText = await screen.findByText(message)
      expect(roleSelect('Marc Dupont').getAttribute('aria-describedby')).toBe(errorText.id)
      expect(roleSelect('Marc Dupont').textContent).toBe('Étudiant')
      expect(roleSelect('Marc Dupont').getAttribute('aria-disabled')).toBeNull()
    })

    it("efface l'erreur quand un nouvel essai réussit", async () => {
      vi.mocked(updateStaffRole)
        .mockRejectedValueOnce(new Error('réseau'))
        .mockResolvedValueOnce({ ...ACCOUNTS[2], role: 'admin' })
      renderPage()
      await screen.findByText('Marc Dupont')

      chooseRole('Marc Dupont', 'Admin')
      await screen.findByText('Changement impossible pour le moment, réessayez plus tard.')
      chooseRole('Marc Dupont', 'Admin')

      await vi.waitFor(() => expect(roleSelect('Marc Dupont').textContent).toBe('Admin'))
      expect(screen.queryByText('Changement impossible pour le moment, réessayez plus tard.')).toBeNull()
    })

    it('propose seulement les rôles du personnel', async () => {
      renderPage()
      await screen.findByText('Marc Dupont')

      fireEvent.click(roleSelect('Marc Dupont'))

      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Étudiant', 'Admin'])
    })

    it("empêche l'admin connecté de changer son propre rôle", async () => {
      const { birth_date: _, ...jane } = ACCOUNTS[0]
      renderPage(jane) // connecté en tant que Jane Doe, admin de la liste
      await screen.findByText('Jane Doe')

      expect(roleSelect('Jane Doe').getAttribute('aria-disabled')).toBe('true')
      expect(screen.getByText('(vous)')).toBeTruthy()
      fireEvent.click(roleSelect('Jane Doe'))
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(updateStaffRole).not.toHaveBeenCalled()
    })
  })

  describe('nouveau compte', () => {
    const NOUVEAU = account(5, 'Anna', 'Cools', 'anna@kineline.be', 'student')

    beforeEach(() => {
      vi.mocked(getUsers).mockImplementation(fakeGetUsers)
      vi.mocked(createStaff).mockResolvedValue(NOUVEAU)
    })

    /** Ouvre le formulaire et crée Anna Cools (étudiante). */
    async function createAnna() {
      fireEvent.click(screen.getByRole('button', { name: 'Nouveau compte' }))
      const form = screen.getByRole('form', { name: 'Nouveau compte du personnel' })
      const type = (label: string, value: string) =>
        fireEvent.change(within(form).getByLabelText(label), { target: { value } })
      type('Prénom', 'Anna')
      type('Nom', 'Cools')
      type('Email', 'anna@kineline.be')
      type('Date de naissance', '2001-05-04')
      type('Mot de passe', 'motdepasse')
      fireEvent.click(within(form).getByRole('button', { name: 'Créer le compte' }))
      await screen.findByText('Compte étudiant créé pour Anna Cools.')
    }

    it('ouvre le formulaire et cache le bouton', async () => {
      renderPage()
      await screen.findByText('Jane Doe')

      fireEvent.click(screen.getByRole('button', { name: 'Nouveau compte' }))

      expect(screen.getByRole('form', { name: 'Nouveau compte du personnel' })).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Nouveau compte' })).toBeNull()
    })

    it('ajoute le compte créé à la liste, trié par nom', async () => {
      renderPage()
      await screen.findByText('Jane Doe')

      await createAnna()

      expect(shownNames()).toEqual(['Anna Cools', 'Jane Doe', 'Marc Dupont', 'Élodie Martin'])
      expect(screen.getByText('4 comptes')).toBeTruthy()
      expect(roleSelect('Anna Cools').textContent).toBe('Étudiant')
    })

    it('ne l’ajoute pas si son rôle n’est pas affiché par le filtre', async () => {
      renderPage()
      await screen.findByText('Jane Doe')
      toggleFilter('Étudiant') // seulement les admins
      await vi.waitFor(() => expect(shownNames()).toEqual(['Jane Doe']))

      await createAnna()

      expect(shownNames()).toEqual(['Jane Doe'])
    })

    it('« Fermer » referme le formulaire', async () => {
      renderPage()
      await screen.findByText('Jane Doe')
      await createAnna()

      fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))

      expect(screen.queryByText('Compte étudiant créé pour Anna Cools.')).toBeNull()
      expect(screen.getByRole('button', { name: 'Nouveau compte' })).toBeTruthy()
    })
  })
})
