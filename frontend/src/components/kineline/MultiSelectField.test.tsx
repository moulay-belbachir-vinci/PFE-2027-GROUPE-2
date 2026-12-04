import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { MultiSelectField } from './MultiSelectField'

const ROLE_OPTIONS = [
  { value: 'client', label: 'Client' },
  { value: 'student', label: 'Étudiant' },
  { value: 'admin', label: 'Admin' },
]

const combobox = () => screen.getByRole('combobox', { name: 'Rôles' })
const listbox = () => screen.queryByRole('listbox')
const option = (name: string) => screen.getByRole('option', { name })
const key = (k: string) => fireEvent.keyDown(combobox(), { key: k })
const checked = () => screen.getAllByRole('option', { selected: true }).map((o) => o.textContent)

describe('MultiSelectField', () => {
  it('résume les options cochées, dans l’ordre des options', () => {
    render(<MultiSelectField label="Rôles" options={ROLE_OPTIONS} defaultValue={['admin', 'student']} />)

    expect(combobox().textContent).toBe('Étudiant, Admin')
    expect(listbox()).toBeNull()
  })

  it('affiche le placeholder quand rien n’est coché', () => {
    render(<MultiSelectField label="Rôles" options={ROLE_OPTIONS} placeholder="Aucun rôle" />)

    expect(combobox().textContent).toBe('Aucun rôle')
  })

  it('affiche allLabel quand tout est coché', () => {
    render(
      <MultiSelectField label="Rôles" options={ROLE_OPTIONS} defaultValue={['client', 'student', 'admin']} allLabel="Tous les rôles" />,
    )

    expect(combobox().textContent).toBe('Tous les rôles')
  })

  it('ouvre une liste à choix multiples avec les options cochées', () => {
    render(<MultiSelectField label="Rôles" options={ROLE_OPTIONS} defaultValue={['student', 'admin']} />)

    fireEvent.click(combobox())

    expect(combobox().getAttribute('aria-expanded')).toBe('true')
    expect(listbox()?.getAttribute('aria-multiselectable')).toBe('true')
    expect(checked()).toEqual(['Étudiant', 'Admin'])
  })

  it('coche et décoche au clic sans fermer la liste, en prévenant le parent', () => {
    const onChange = vi.fn()
    render(<MultiSelectField label="Rôles" options={ROLE_OPTIONS} defaultValue={['student', 'admin']} onChange={onChange} />)

    fireEvent.click(combobox())
    fireEvent.click(option('Client'))

    expect(onChange).toHaveBeenLastCalledWith(['client', 'student', 'admin'])
    expect(listbox()).not.toBeNull()

    fireEvent.click(option('Étudiant'))

    expect(onChange).toHaveBeenLastCalledWith(['client', 'admin'])
    expect(combobox().textContent).toBe('Client, Admin')
  })

  it('suit la valeur du parent en mode contrôlé', () => {
    function Controlled() {
      const [roles, setRoles] = useState<string[]>(['student'])
      return (
        <>
          <MultiSelectField label="Rôles" options={ROLE_OPTIONS} value={roles} onChange={setRoles} />
          <output>{roles.join('|')}</output>
        </>
      )
    }
    render(<Controlled />)

    fireEvent.click(combobox())
    fireEvent.click(option('Admin'))

    expect(screen.getByRole('status').textContent).toBe('student|admin')
    expect(combobox().textContent).toBe('Étudiant, Admin')
  })

  it('se pilote au clavier : flèches, Espace pour cocher, Échap pour fermer', () => {
    const onChange = vi.fn()
    render(<MultiSelectField label="Rôles" options={ROLE_OPTIONS} onChange={onChange} />)

    key('ArrowDown') // ouvre, sur la première option
    expect(combobox().getAttribute('aria-activedescendant')).toBe(option('Client').id)

    key('ArrowDown')
    key(' ')
    expect(onChange).toHaveBeenLastCalledWith(['student'])

    key('End')
    key('Enter')
    expect(onChange).toHaveBeenLastCalledWith(['student', 'admin'])
    expect(listbox()).not.toBeNull()

    key('Escape')
    expect(listbox()).toBeNull()
    expect(combobox().textContent).toBe('Étudiant, Admin')
  })

  it('ferme la liste au clic en dehors', () => {
    render(<MultiSelectField label="Rôles" options={ROLE_OPTIONS} />)

    fireEvent.click(combobox())
    fireEvent.mouseDown(document.body)

    expect(listbox()).toBeNull()
  })

  it('ne s’ouvre pas quand il est désactivé', () => {
    render(<MultiSelectField label="Rôles" options={ROLE_OPTIONS} disabled />)

    fireEvent.click(combobox())
    key('Enter')

    expect(listbox()).toBeNull()
    expect(combobox().getAttribute('aria-disabled')).toBe('true')
  })

  it('envoie un champ caché par valeur cochée dans un formulaire', () => {
    const { container } = render(
      <form>
        <MultiSelectField label="Rôles" name="roles" options={ROLE_OPTIONS} defaultValue={['student', 'admin']} />
      </form>,
    )

    const form = container.querySelector('form') as HTMLFormElement
    expect(new FormData(form).getAll('roles')).toEqual(['student', 'admin'])
  })

  it('affiche l’erreur et la relie au champ', () => {
    render(<MultiSelectField label="Rôles" options={ROLE_OPTIONS} error="Choisissez au moins un rôle" />)

    const error = screen.getByText('Choisissez au moins un rôle')
    expect(combobox().getAttribute('aria-describedby')).toBe(error.id)
    expect(combobox().getAttribute('aria-invalid')).toBe('true')
  })
})
