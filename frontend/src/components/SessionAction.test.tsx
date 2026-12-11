import { render, screen } from '@testing-library/react'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { userWithRole } from '../test/renderWithContext'
import type { User } from '../types/auth'
import type { SessionPlanning } from '../types/sessionType'
import SessionAction from './SessionAction'

const session = (overrides: Partial<SessionPlanning> = {}): SessionPlanning => ({
  id: 's1',
  schedule_id: 'sc1',
  activity_id: 'a1',
  activity_name: 'Aquabike',
  start_datetime: '2099-01-10T18:00:00',
  end_datetime: '2099-01-10T19:00:00',
  capacity: 16,
  status: 'PLANNED',
  ...overrides,
})

function renderAction(session: SessionPlanning, user: User | null) {
  const router = createMemoryRouter([{ path: '*', element: <SessionAction session={session} user={user} /> }])
  render(<RouterProvider router={router} />)
}

describe('SessionAction', () => {
  it.each([
    ['un visiteur', null],
    ['un client', userWithRole('client')],
  ])('propose « Réserver » à %s', (_who, user) => {
    renderAction(session(), user)

    expect(screen.getByRole('link', { name: /Réserver/ }).getAttribute('href')).toBe('/planning/s1/reserver')
  })

  it('propose « Gérer » à un admin', () => {
    renderAction(session(), userWithRole('admin'))

    expect(screen.getByRole('link', { name: 'Gérer' }).getAttribute('href')).toBe('/seances/s1')
    expect(screen.queryByRole('link', { name: /Réserver/ })).toBeNull()
  })

  it('propose « Gérer » à un étudiant (accueil : inscription et encaissement)', () => {
    renderAction(session(), userWithRole('student'))

    expect(screen.getByRole('link', { name: 'Gérer' }).getAttribute('href')).toBe('/seances/s1')
    expect(screen.queryByRole('link', { name: /Réserver/ })).toBeNull()
  })

  it.each([
    ['annulée', session({ status: 'CANCELED' })],
    ['déjà commencée', session({ start_datetime: '2020-01-10T18:00:00', end_datetime: '2020-01-10T19:00:00' })],
  ])('ne propose pas de réserver une séance %s', (_state, session) => {
    renderAction(session, userWithRole('client'))

    expect(screen.queryAllByRole('link')).toHaveLength(0)
  })

  it('laisse l’admin gérer une séance déjà commencée', () => {
    renderAction(session({ start_datetime: '2020-01-10T18:00:00' }), userWithRole('admin'))

    expect(screen.getByRole('link', { name: 'Gérer' })).toBeTruthy()
  })

  it('ne propose pas à l’admin de gérer une séance annulée', () => {
    renderAction(session({ status: 'CANCELED' }), userWithRole('admin'))

    expect(screen.queryAllByRole('link')).toHaveLength(0)
  })
})
