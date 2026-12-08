import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { mockFetch } from '../test/mockFetch'
import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { Reservation } from '../types/reservation'
import MySessionsPage from './MySessionsPage'

const reservation = (overrides: Partial<Reservation>): Reservation => ({
  id: crypto.randomUUID(),
  user_id: 'u1',
  session_id: 's1',
  with_subscription: false,
  status: 'CONFIRMED',
  created_at: '2026-01-01T10:00:00Z',
  activity_name: 'Aquabike',
  start_datetime: '2099-01-10T18:00:00',
  end_datetime: '2099-01-10T19:00:00',
  ...overrides,
})

const renderPage = () =>
  renderWithContext([{ path: 'mes-seances', element: <MySessionsPage /> }], {
    context: { user: userWithRole('client') },
    initialPath: '/mes-seances',
  })

describe('MySessionsPage', () => {
  it('sépare les séances à venir de l’historique', async () => {
    const fetchMock = mockFetch(200, [
      reservation({ activity_name: 'Aquabike' }),
      reservation({ activity_name: 'Aquagym', start_datetime: '2020-01-10T18:00:00', end_datetime: '2020-01-10T19:00:00' }),
      reservation({ activity_name: 'Natation', status: 'CANCELED' }),
    ])
    renderPage()

    const upcoming = await screen.findByRole('table', { name: 'Séances à venir' })
    const history = screen.getByRole('table', { name: 'Séances passées ou annulées' })

    expect(within(upcoming).getByText('Aquabike')).toBeTruthy()
    expect(within(history).getByText('Aquagym')).toBeTruthy()
    expect(within(history).getByText('Natation')).toBeTruthy()
    expect(within(history).getByText('Annulée')).toBeTruthy()
    expect(fetchMock.mock.calls[0][0]).toBe('/api/reservations/me')
  })

  it('affiche un message lisible si le chargement échoue', async () => {
    mockFetch(500, { code: 'internal_error', message: 'boom' })
    renderPage()

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Impossible de charger vos séances pour le moment, réessayez plus tard.',
    )
  })
})
