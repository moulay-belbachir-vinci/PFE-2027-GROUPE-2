import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { Reservation } from '../types/reservation'
import type { ActivitySchedule } from '../types/scheduleType'
import type { Subscription } from '../types/subscription'
import ClientSpacePage from './ClientSpacePage'

const reservation = (activity: string, start: string, overrides: Partial<Reservation> = {}): Reservation => ({
  id: crypto.randomUUID(),
  user_id: 'u1',
  session_id: crypto.randomUUID(),
  with_subscription: false,
  status: 'CONFIRMED',
  created_at: '2026-01-01T10:00:00Z',
  activity_name: activity,
  start_datetime: start,
  end_datetime: start,
  ...overrides,
})

const subscription = (overrides: Partial<Subscription>): Subscription => ({
  id: crypto.randomUUID(),
  user_id: 'u1',
  formula_id: 'f1',
  activity_id: 'aquagym',
  price_paid_cents: 10500,
  remaining_sessions: 7,
  start_date: '2026-11-01',
  end_date: '2027-01-24',
  status: 'active',
  created_at: '2026-11-01T10:00:00Z',
  activity_name: 'Aquagym',
  formula_description: '10 séances (15 semaines)',
  ...overrides,
})

const activities: ActivitySchedule[] = [
  { activity_id: 'aquagym', activity_name: 'Aquagym', schedules: [] },
  { activity_id: 'aquabike', activity_name: 'Aquabike', schedules: [] },
]

type MockEntry = unknown | { status: number; body: unknown }

/** Répond selon l'URL demandée ; une URL absente répond 500. */
function mockApi(responses: Record<string, MockEntry>) {
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = String(input)
    if (!(url in responses)) return new Response(JSON.stringify({ code: 'internal_error' }), { status: 500 })
    const entry = responses[url]
    if (entry && typeof entry === 'object' && 'status' in entry && 'body' in entry) {
      const { status, body } = entry as { status: number; body: unknown }
      return new Response(JSON.stringify(body), { status })
    }
    return new Response(JSON.stringify(entry), { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const renderPage = () =>
  renderWithContext([{ path: 'espace', element: <ClientSpacePage /> }], {
    context: { user: userWithRole('client'), activities },
    initialPath: '/espace',
  })

describe('ClientSpacePage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-09T14:00:00'))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('affiche la prochaine séance, les compteurs et les abonnements', async () => {
    mockApi({
      '/api/reservations/me': [
        reservation('Aquabike', '2026-12-12T09:00:00'),
        reservation('Aquagym', '2026-12-10T10:00:00'), // la prochaine
        reservation('Aquagym', '2026-12-01T10:00:00'), // passée : suivie
        reservation('Aquabike', '2026-12-11T09:00:00', { status: 'CANCELED' }), // annulée : ignorée
      ],
      '/api/subscriptions/me': [
        subscription({ activity_id: 'aquabike', status: 'ended', remaining_sessions: 0 }),
        subscription({}),
      ],
    })
    renderPage()

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Bonjour Jane')

    const stats = screen.getByRole('region', { name: 'Chiffres clés' })
    expect(await within(stats).findByText('10:00')).toBeTruthy()
    expect(within(stats).getByText(/^Aquagym, jeudi 10 décembre$/)).toBeTruthy()
    expect(within(stats).getByText('2')).toBeTruthy() // à venir
    expect(within(stats).getByText('Aquagym : 7 séances')).toBeTruthy()

    const next = screen.getByRole('table', { name: 'Mes prochaines séances' })
    expect(within(next).getAllByRole('row')).toHaveLength(3) // en-tête + 2 séances confirmées à venir

    const subs = await screen.findByRole('table', { name: 'Mes abonnements' })
    const rows = within(subs).getAllByRole('row')
    // l'abonnement actif passe avant le terminé
    expect(within(rows[1]).getByText('Actif')).toBeTruthy()
    expect(within(rows[2]).getByText('Terminé')).toBeTruthy()
  })

  it('garde une partie utilisable si l’autre ne se charge pas', async () => {
    mockApi({ '/api/reservations/me': [] })
    renderPage()

    expect(
      await screen.findByText('Impossible de charger vos abonnements pour le moment, réessayez plus tard.'),
    ).toBeTruthy()
    expect(await screen.findByText('Aucune séance à venir. Réservez votre place depuis le planning.')).toBeTruthy()
  })

  it('permet au client connecté de modifier son mot de passe sans code email', async () => {
    const fetchMock = mockApi({
      '/api/reservations/me': [],
      '/api/subscriptions/me': [],
      '/api/auth/password': { message: 'Mot de passe modifié avec succès.' },
    })
    renderPage()

    fireEvent.change(screen.getByLabelText('Mot de passe actuel'), {
      target: { value: 'ancien_secret' },
    })
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.change(screen.getByLabelText('Confirmer le nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/auth/password',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({
            current_password: 'ancien_secret',
            new_password: 'nouveau_secret_123',
          }),
        }),
      )
    })

    expect(await screen.findByText('Mot de passe modifié avec succès.')).toBeTruthy()
  })

  it('refuse si la confirmation ne correspond pas', async () => {
    const fetchMock = mockApi({
      '/api/reservations/me': [],
      '/api/subscriptions/me': [],
    })
    renderPage()

    fireEvent.change(screen.getByLabelText('Mot de passe actuel'), {
      target: { value: 'ancien_secret' },
    })
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.change(screen.getByLabelText('Confirmer le nouveau mot de passe'), {
      target: { value: 'autre_secret_456' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Les deux nouveaux mots de passe ne correspondent pas.',
    )
    expect(fetchMock).not.toHaveBeenCalledWith('/api/auth/password', expect.anything())
  })

  it('affiche l’erreur de l’API si le mot de passe actuel est incorrect', async () => {
    mockApi({
      '/api/reservations/me': [],
      '/api/subscriptions/me': [],
      '/api/auth/password': {
        status: 400,
        body: { code: 'bad_request', message: 'Mot de passe actuel incorrect' },
      },
    })
    renderPage()

    fireEvent.change(screen.getByLabelText('Mot de passe actuel'), {
      target: { value: 'mauvais' },
    })
    fireEvent.change(screen.getByLabelText('Nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.change(screen.getByLabelText('Confirmer le nouveau mot de passe'), {
      target: { value: 'nouveau_secret_123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Mot de passe actuel incorrect')
  })
})
