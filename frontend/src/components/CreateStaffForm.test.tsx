import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '../services/apiClient'
import { createStaff } from '../services/users'
import type { UserAccount } from '../types/auth'
import CreateStaffForm from './CreateStaffForm'

vi.mock('../services/users')
// mot de passe généré connu d'avance (le vrai générateur a ses propres tests)
vi.mock('../utils/password', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/password')>()),
  generatePassword: () => 'Kx7mPq2rTz9a',
}))

const CREATED: UserAccount = {
  id: '0190a7c2-0000-7000-8000-000000000300',
  first_name: 'Jane',
  last_name: 'Doe',
  email: 'jane@kineline.be',
  birth_date: '2000-01-31',
  role: 'admin',
}

function renderForm() {
  const onCreated = vi.fn()
  const onClose = vi.fn()
  render(<CreateStaffForm onCreated={onCreated} onClose={onClose} />)
  return { onCreated, onClose }
}

const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement
const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Créer le compte' }))

/** Remplit un formulaire valide (rôle Admin, mot de passe généré). */
function fillValid() {
  type('Prénom', ' Jane ')
  type('Nom', 'Doe')
  type('Email', 'jane@kineline.be')
  type('Date de naissance', '2000-01-31')
  fireEvent.click(screen.getByRole('button', { name: 'Générer' }))
  fireEvent.click(screen.getByRole('combobox', { name: 'Rôle' }))
  fireEvent.click(screen.getByRole('option', { name: 'Admin' }))
}

describe('CreateStaffForm', () => {
  beforeEach(() => {
    vi.mocked(createStaff).mockReset()
  })

  it('propose seulement les rôles du personnel, Étudiant par défaut', () => {
    renderForm()

    const role = screen.getByRole('combobox', { name: 'Rôle' })
    expect(role.textContent).toBe('Étudiant')
    fireEvent.click(role)
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Étudiant', 'Admin'])
  })

  it('« Générer » remplit le mot de passe, affiché en clair', () => {
    renderForm()

    fireEvent.click(screen.getByRole('button', { name: 'Générer' }))

    expect(field('Mot de passe').value).toBe('Kx7mPq2rTz9a')
    expect(field('Mot de passe').type).toBe('text')
  })

  it('vérifie les champs avant d’envoyer', () => {
    renderForm()

    type('Email', 'pas-un-email')
    type('Mot de passe', 'court')
    submit()

    expect(screen.getByText('Le prénom est obligatoire.')).toBeTruthy()
    expect(screen.getByText('Le nom est obligatoire.')).toBeTruthy()
    expect(screen.getByText('Adresse email invalide.')).toBeTruthy()
    expect(screen.getByText('La date de naissance est obligatoire.')).toBeTruthy()
    expect(screen.getByText('Au moins 8 caractères.')).toBeTruthy()
    expect(field('Email').getAttribute('aria-invalid')).toBe('true')
    expect(createStaff).not.toHaveBeenCalled()
  })

  it('efface l’erreur d’un champ dès qu’on le modifie', () => {
    renderForm()
    submit()

    type('Prénom', 'J')

    expect(screen.queryByText('Le prénom est obligatoire.')).toBeNull()
    expect(screen.getByText('Le nom est obligatoire.')).toBeTruthy()
  })

  it('envoie le compte, prévient la page et rappelle les identifiants', async () => {
    vi.mocked(createStaff).mockResolvedValue(CREATED)
    const { onCreated } = renderForm()

    fillValid()
    submit()

    expect(await screen.findByRole('status')).toBeTruthy()
    expect(createStaff).toHaveBeenCalledExactlyOnceWith({
      first_name: ' Jane ', // le backend nettoie les espaces
      last_name: 'Doe',
      email: 'jane@kineline.be',
      birth_date: '2000-01-31',
      password: 'Kx7mPq2rTz9a',
      role: 'admin',
    })
    expect(onCreated).toHaveBeenCalledExactlyOnceWith(CREATED)
    expect(screen.getByRole('status').textContent).toBe('Compte admin créé pour Jane Doe.')
    expect(screen.getByText('Kx7mPq2rTz9a')).toBeTruthy()
    expect(screen.queryByRole('form')).toBeNull()
  })

  it('« Créer un autre compte » repart d’un formulaire vide', async () => {
    vi.mocked(createStaff).mockResolvedValue(CREATED)
    renderForm()
    fillValid()
    submit()
    await screen.findByRole('status')

    fireEvent.click(screen.getByRole('button', { name: 'Créer un autre compte' }))

    expect(field('Prénom').value).toBe('')
    expect(field('Mot de passe').value).toBe('')
    expect(screen.queryByText('Kx7mPq2rTz9a')).toBeNull()
  })

  it('signale un email déjà utilisé (409) sur le champ email', async () => {
    vi.mocked(createStaff).mockRejectedValue(new ApiError(409, 'conflict', 'Un compte existe déjà avec cet email'))
    const { onCreated } = renderForm()

    fillValid()
    submit()

    expect(await screen.findByText('Un compte existe déjà avec cet email.')).toBeTruthy()
    expect(field('Email').getAttribute('aria-invalid')).toBe('true')
    expect(onCreated).not.toHaveBeenCalled()
  })

  it.each([
    [new ApiError(422, 'validation_error', 'Date de naissance invalide'), 'Date de naissance invalide'],
    [new Error('réseau'), 'Création impossible pour le moment, réessayez plus tard.'],
  ])('affiche l’erreur du formulaire (%s)', async (error, message) => {
    vi.mocked(createStaff).mockRejectedValue(error)
    renderForm()

    fillValid()
    submit()

    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(field('Prénom').value).toBe(' Jane ') // la saisie est gardée
  })

  it('bloque les boutons pendant l’envoi', () => {
    vi.mocked(createStaff).mockReturnValue(new Promise(() => {}))
    renderForm()

    fillValid()
    submit()

    expect((screen.getByRole('button', { name: 'Création…' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Annuler' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('« Annuler » ferme le formulaire', () => {
    const { onClose } = renderForm()

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))

    expect(onClose).toHaveBeenCalledOnce()
  })
})
