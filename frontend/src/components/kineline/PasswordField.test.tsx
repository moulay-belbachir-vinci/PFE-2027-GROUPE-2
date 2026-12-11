import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { PasswordField } from './PasswordField'

const passwordInput = () => screen.getByLabelText('Mot de passe') as HTMLInputElement

describe('PasswordField', () => {
  it('masque le mot de passe par défaut', () => {
    render(<PasswordField label="Mot de passe" />)

    expect(passwordInput().type).toBe('password')
    expect(screen.getByRole('button', { name: 'Afficher le mot de passe' })).toBeTruthy()
  })

  it("affiche puis masque le mot de passe avec l'œil", () => {
    render(<PasswordField label="Mot de passe" />)

    fireEvent.click(screen.getByRole('button', { name: 'Afficher le mot de passe' }))
    expect(passwordInput().type).toBe('text')
    expect(screen.getByRole('button', { name: 'Masquer le mot de passe' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Masquer le mot de passe' }))
    expect(passwordInput().type).toBe('password')
  })

  it("garde la saisie quand on change l'affichage", () => {
    render(<PasswordField label="Mot de passe" defaultValue="secret" />)

    fireEvent.click(screen.getByRole('button', { name: 'Afficher le mot de passe' }))

    expect(passwordInput().value).toBe('secret')
  })

  it("ne soumet pas le formulaire quand on clique sur l'œil", () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <PasswordField label="Mot de passe" />
      </form>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Afficher le mot de passe' }))

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("désactive l'œil quand le champ est désactivé", () => {
    render(<PasswordField label="Mot de passe" disabled />)

    expect((screen.getByRole('button', { name: 'Afficher le mot de passe' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
