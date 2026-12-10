import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { Role } from '../types/auth'
import PlanningPages from './PlanningPages'

const renderPlanning = (role: Role | null, initialPath = '/planning') =>
  renderWithContext([{ path: 'planning', element: <PlanningPages /> }], {
    context: { user: role ? userWithRole(role) : null },
    initialPath,
  })

describe('PlanningPages', () => {
  it("l'admin ouvre la popup de génération depuis le planning, sans changer de page", () => {
    const { router } = renderPlanning('admin')

    fireEvent.click(screen.getByRole('button', { name: 'Générer séance' }))

    expect(screen.getByRole('dialog', { name: 'Générer le planning' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/planning')
    expect(router.state.location.search).toBe('?generer=')
  })

  it("« Annuler » ferme la popup et retire ?generer de l'adresse", () => {
    const { router } = renderPlanning('admin', '/planning?generer')

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(router.state.location.search).toBe('')
  })

  it.each(['client', 'student', null] as const)('ne montre pas la popup à un %s, même avec ?generer', (role) => {
    renderPlanning(role, '/planning?generer')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Générer séance' })).toBeNull()
  })
})
