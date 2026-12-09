import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { mockFetch } from '../test/mockFetch'
import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { SessionPlanning } from '../types/sessionType'
import StudentSpacePage from './StudentSpacePage'

const session = (start: string, overrides: Partial<SessionPlanning> = {}): SessionPlanning => ({
  id: crypto.randomUUID(),
  schedule_id: 'sch',
  activity_id: 'act',
  activity_name: 'Aquabike',
  start_datetime: start,
  end_datetime: start.replace(/T\d\d/, (hour) => `T${String(Number(hour.slice(1)) + 1).padStart(2, '0')}`),
  capacity: 12,
  status: 'PLANNED',
  ...overrides,
})

const renderPage = (sessions: SessionPlanning[]) =>
  renderWithContext([{ path: 'etudiant', element: <StudentSpacePage /> }], {
    context: { user: userWithRole('student'), sessions },
    initialPath: '/etudiant',
  })

describe('StudentSpacePage', () => {
  beforeEach(() => {
    // seul Date est figé (mercredi 9 décembre 2026, 14h) : les promesses et timers restent réels
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-09T14:00:00'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("affiche les chiffres clés et les séances d'aujourd'hui et des prochains jours", async () => {
    const fetchMock = mockFetch(200, [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }])
    renderPage([
      session('2026-12-09T09:00:00', { activity_name: 'Aquagym' }), // ce matin, déjà passée
      session('2026-12-09T18:00:00', { activity_name: 'Aquapower' }), // la prochaine
      session('2026-12-09T19:00:00', { activity_name: 'Aquabike', status: 'CANCELED' }),
      session('2026-12-11T10:00:00', { activity_name: 'Natation' }),
      session('2027-01-20T10:00:00', { activity_name: 'Plus tard' }), // hors semaine
    ])

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Bonjour Jane')

    const stats = screen.getByRole('region', { name: 'Chiffres clés' })
    expect(within(stats).getByText('18:00')).toBeTruthy()
    expect(within(stats).getByText('Aquapower')).toBeTruthy()
    expect(within(stats).getByText('1 annulée(s) ou terminée(s)')).toBeTruthy()
    expect(await within(stats).findByText('3')).toBeTruthy() // clients
    expect(fetchMock.mock.calls[0][0]).toBe('/api/clients')

    const today = screen.getByRole('table', { name: "Séances d'aujourd'hui" })
    expect(within(today).getByText('Aquagym')).toBeTruthy()
    // le statut est une colonne secondaire : le tableau l'affiche deux fois (desktop + mobile)
    expect(within(today).getAllByText('Annulée').length).toBeGreaterThan(0)

    const coming = screen.getByRole('table', { name: 'Séances des prochains jours' })
    expect(within(coming).getByText('Natation')).toBeTruthy()
    expect(within(coming).queryByText('Plus tard')).toBeNull()
    expect(within(coming).queryByText('Aquapower')).toBeNull()
  })

  it('reste utilisable si les clients ne se chargent pas', async () => {
    mockFetch(500, { code: 'internal_error', message: 'boom' })
    renderPage([])

    expect(await screen.findByText('Chargement impossible')).toBeTruthy()
    expect(screen.getByText("Aucune séance aujourd'hui.")).toBeTruthy()
    expect(screen.getByText("Plus de séance aujourd'hui")).toBeTruthy()
  })
})
