import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { ActionMenu } from './ActionMenu'

const renderMenu = (onSelect = vi.fn()) =>
  render(
    <MemoryRouter>
      <ActionMenu
        label="Actions du créneau"
        items={[
          { label: 'Modifier', to: '/edit' },
          { label: 'Supprimer', danger: true, onSelect },
        ]}
      />
    </MemoryRouter>,
  )

const button = () => screen.getByRole('button', { name: 'Actions du créneau' })

describe('ActionMenu', () => {
  it('ouvre le menu au clic, avec ses actions', () => {
    renderMenu()

    expect(screen.queryByRole('menu')).toBeNull()
    fireEvent.click(button())

    expect(button().getAttribute('aria-expanded')).toBe('true')
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Modifier', 'Supprimer'])
    expect(screen.getByRole('menuitem', { name: 'Modifier' }).getAttribute('href')).toBe('/edit')
  })

  it("lance l'action choisie et ferme le menu", () => {
    const onSelect = vi.fn()
    renderMenu(onSelect)

    fireEvent.click(button())
    fireEvent.click(screen.getByRole('menuitem', { name: 'Supprimer' }))

    expect(onSelect).toHaveBeenCalledOnce()
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('se ferme sur Échap et au clic dehors', () => {
    renderMenu()

    fireEvent.click(button())
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()

    fireEvent.click(button())
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('menu')).toBeNull()
  })
})
