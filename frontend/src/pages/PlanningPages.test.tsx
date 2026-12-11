import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { Role } from '../types/auth'
import type { SessionPlanning } from '../types/sessionType'
import PlanningPages from './PlanningPages'

const SESSIONS: SessionPlanning[] = [
  {
    id: 's-planned',
    schedule_id: 'sch-1',
    activity_id: 'act-1',
    activity_name: 'Aquagym',
    start_datetime: '2026-12-14T13:00:00',
    end_datetime: '2026-12-14T13:45:00',
    capacity: 16,
    status: 'PLANNED',
  },
  {
    id: 's-canceled',
    schedule_id: 'sch-2',
    activity_id: 'act-2',
    activity_name: 'Aquabike',
    start_datetime: '2026-12-14T18:30:00',
    end_datetime: '2026-12-14T19:15:00',
    capacity: 16,
    status: 'CANCELED',
  },
]

const renderPlanning = (role: Role | null, initialPath = '/planning', sessions: SessionPlanning[] = []) =>
  renderWithContext([{ path: 'planning', element: <PlanningPages /> }], {
    context: { user: role ? userWithRole(role) : null, sessions },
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

  it('permet à l’admin de filtrer uniquement les séances annulées ou toutes les séances', () => {
    renderPlanning('admin', '/planning', SESSIONS)

    expect(screen.getByText('Aquagym')).toBeTruthy()
    expect(screen.queryByText('Aquabike')).toBeNull()

    const statusSelect = screen.getByLabelText('Statut :')
    fireEvent.change(statusSelect, { target: { value: 'CANCELED' } })

    expect(screen.queryByText('Aquagym')).toBeNull()
    expect(screen.getByText('Aquabike')).toBeTruthy()
    expect(screen.getByText('Annulée')).toBeTruthy()

    fireEvent.change(statusSelect, { target: { value: 'ALL' } })

    expect(screen.getByText('Aquagym')).toBeTruthy()
    expect(screen.getByText('Aquabike')).toBeTruthy()
  })

  it('cache les séances annulées et le filtre statut pour un client', () => {
    renderPlanning('client', '/planning', SESSIONS)

    expect(screen.getByText('Aquagym')).toBeTruthy()
    expect(screen.queryByText('Aquabike')).toBeNull()
    expect(screen.queryByLabelText('Statut :')).toBeNull()
  })
})
