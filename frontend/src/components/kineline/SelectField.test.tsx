import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { SelectField } from './SelectField'

const ROLE_OPTIONS = [
  { value: 'client', label: 'Client' },
  { value: 'student', label: 'Étudiant' },
  { value: 'admin', label: 'Admin' },
]

const combobox = (name = 'Rôle') => screen.getByRole('combobox', { name })
/** La liste ouverte (`hidden` la retire de l'arbre d'accessibilité quand elle est fermée). */
const listbox = () => screen.queryByRole('listbox')
const key = (k: string) => fireEvent.keyDown(combobox(), { key: k })

describe('SelectField', () => {
  it("relie l'intitulé au champ et affiche l'option choisie", () => {
    render(<SelectField label="Rôle" options={ROLE_OPTIONS} defaultValue="student" />)

    expect(combobox().textContent).toBe('Étudiant')
    expect(combobox().getAttribute('aria-expanded')).toBe('false')
    expect(listbox()).toBeNull()
  })

  it('choisit la première option par défaut', () => {
    render(<SelectField label="Rôle" options={ROLE_OPTIONS} />)

    expect(combobox().textContent).toBe('Client')
  })

  it('ouvre la liste au clic, avec les options dans l’ordre', () => {
    render(<SelectField label="Rôle" options={ROLE_OPTIONS} defaultValue="student" />)

    fireEvent.click(combobox())

    expect(combobox().getAttribute('aria-expanded')).toBe('true')
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Client', 'Étudiant', 'Admin'])
    expect(screen.getByRole('option', { selected: true }).textContent).toBe('Étudiant')
  })

  it('choisit une option au clic, prévient le parent et ferme la liste', () => {
    const onChange = vi.fn()
    render(<SelectField label="Rôle" options={ROLE_OPTIONS} defaultValue="client" onChange={onChange} />)

    fireEvent.click(combobox())
    fireEvent.click(screen.getByRole('option', { name: 'Admin' }))

    expect(onChange).toHaveBeenCalledExactlyOnceWith('admin')
    expect(combobox().textContent).toBe('Admin')
    expect(listbox()).toBeNull()
  })

  it("ne prévient pas le parent quand on rechoisit l'option actuelle", () => {
    const onChange = vi.fn()
    render(<SelectField label="Rôle" options={ROLE_OPTIONS} defaultValue="client" onChange={onChange} />)

    fireEvent.click(combobox())
    fireEvent.click(screen.getByRole('option', { name: 'Client' }))

    expect(onChange).not.toHaveBeenCalled()
  })

  it("en mode contrôlé, affiche la valeur du parent et pas l'option cliquée", () => {
    const onChange = vi.fn()
    render(<SelectField label="Rôle" options={ROLE_OPTIONS} value="client" onChange={onChange} />)

    fireEvent.click(combobox())
    fireEvent.click(screen.getByRole('option', { name: 'Admin' }))

    expect(onChange).toHaveBeenCalledWith('admin')
    // le parent n'a pas changé `value` : le champ reste sur Client
    expect(combobox().textContent).toBe('Client')
  })

  it('se pilote au clavier : flèches, Entrée', () => {
    const onChange = vi.fn()
    render(<SelectField label="Rôle" options={ROLE_OPTIONS} defaultValue="client" onChange={onChange} />)

    key('ArrowDown') // ouvre, sur l'option choisie (Client)
    expect(listbox()).toBeTruthy()
    expect(combobox().getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: 'Client' }).id)

    key('ArrowDown') // -> Étudiant
    key('ArrowDown') // -> Admin
    key('ArrowDown') // reste sur Admin (dernière)
    expect(combobox().getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: 'Admin' }).id)

    key('ArrowUp') // -> Étudiant
    key('Enter')

    expect(onChange).toHaveBeenCalledExactlyOnceWith('student')
    expect(listbox()).toBeNull()
  })

  it('Début et Fin vont à la première et à la dernière option', () => {
    render(<SelectField label="Rôle" options={ROLE_OPTIONS} defaultValue="student" />)

    key('Enter')
    key('End')
    expect(combobox().getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: 'Admin' }).id)
    key('Home')
    expect(combobox().getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: 'Client' }).id)
  })

  it('Échap ferme la liste sans rien changer', () => {
    const onChange = vi.fn()
    render(<SelectField label="Rôle" options={ROLE_OPTIONS} defaultValue="client" onChange={onChange} />)

    key(' ')
    key('ArrowDown')
    key('Escape')

    expect(listbox()).toBeNull()
    expect(onChange).not.toHaveBeenCalled()
    expect(combobox().textContent).toBe('Client')
  })

  it('se ferme au clic en dehors', () => {
    render(
      <div>
        <SelectField label="Rôle" options={ROLE_OPTIONS} />
        <p>Ailleurs</p>
      </div>,
    )

    fireEvent.click(combobox())
    fireEvent.mouseDown(screen.getByText('Ailleurs'))

    expect(listbox()).toBeNull()
  })

  it("ne s'ouvre pas quand il est désactivé", () => {
    render(<SelectField label="Rôle" options={ROLE_OPTIONS} disabled />)

    fireEvent.click(combobox())
    key('ArrowDown')

    expect(listbox()).toBeNull()
    expect(combobox().getAttribute('aria-disabled')).toBe('true')
    expect(combobox().tabIndex).toBe(-1)
  })

  it('garde l’intitulé pour les lecteurs d’écran quand il est caché', () => {
    render(<SelectField label="Rôle de Jane Doe" options={ROLE_OPTIONS} hideLabel />)

    expect(combobox('Rôle de Jane Doe')).toBeTruthy()
    expect(screen.getByText('Rôle de Jane Doe').className).toContain('sr-only')
  })

  it("affiche l'erreur et la relie au champ", () => {
    render(<SelectField label="Rôle" options={ROLE_OPTIONS} error="Changement impossible." />)

    expect(combobox().getAttribute('aria-invalid')).toBe('true')
    expect(combobox().getAttribute('aria-describedby')).toBe(screen.getByText('Changement impossible.').id)
  })

  it('envoie la valeur dans un formulaire via un champ caché', () => {
    const { container } = render(<SelectField label="Rôle" name="role" options={ROLE_OPTIONS} defaultValue="admin" />)

    expect(container.querySelector<HTMLInputElement>('input[type="hidden"][name="role"]')?.value).toBe('admin')
  })
})
