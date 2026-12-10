import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '../services/apiClient'
import { createReservation } from '../services/reservations'
import { getMySubscriptions } from '../services/subscriptions'
import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { Reservation } from '../types/reservation'
import type { SessionPlanning } from '../types/sessionType'
import type { Subscription } from '../types/subscription'
import BookSessionPage from './BookSessionPage'

// seuls les appels réseau sont simulés
vi.mock('../services/reservations')
vi.mock('../services/subscriptions')

const SESSION: SessionPlanning = {
  id: 's1',
  schedule_id: 'sc1',
  activity_id: 'a1',
  activity_name: 'Aquabike',
  start_datetime: '2099-01-10T18:30:00',
  end_datetime: '2099-01-10T19:15:00',
  capacity: 16,
  status: 'PLANNED',
}

/** Un abonnement Aquabike actif, valable le jour de la séance, avec 9 crédits. */
const SUBSCRIPTION: Subscription = {
  id: 'sub1',
  user_id: 'u1',
  formula_id: 'f1',
  activity_id: 'a1',
  price_paid_cents: 11000,
  remaining_sessions: 9,
  start_date: '2098-12-01',
  end_date: '2099-03-01',
  status: 'active',
  created_at: '2098-12-01T10:00:00Z',
}

const reservation = (with_subscription: boolean): Reservation => ({
  id: 'r1',
  user_id: 'u1',
  session_id: SESSION.id,
  with_subscription,
  status: 'CONFIRMED',
  created_at: '2026-01-01T10:00:00Z',
  activity_name: SESSION.activity_name,
  start_datetime: SESSION.start_datetime,
  end_datetime: SESSION.end_datetime,
})

function renderPage(sessionId = SESSION.id) {
  return renderWithContext([{ path: 'planning/:sessionId/reserver', element: <BookSessionPage /> }], {
    context: { user: userWithRole('client'), sessions: [SESSION] },
    initialPath: `/planning/${sessionId}/reserver`,
  })
}

describe('BookSessionPage', () => {
  beforeEach(() => {
    vi.mocked(createReservation).mockReset()
    vi.mocked(getMySubscriptions).mockReset().mockResolvedValue([])
  })

  it('affiche la séance et l’heure limite d’annulation', async () => {
    renderPage()

    expect(screen.getByText('Aquabike')).toBeTruthy()
    expect(screen.getByText(/de 18:30 à 19:15/)).toBeTruthy()
    // séance du soir : annulable jusqu'à 12h le jour même
    expect(screen.getByText(/Vous pourrez annuler jusqu'au .* à 12:00\./)).toBeTruthy()
    await screen.findByRole('button', { name: 'Réserver à l’unité' })
  })

  it('attend de connaître les abonnements avant de laisser réserver', () => {
    vi.mocked(getMySubscriptions).mockReturnValue(new Promise(() => {}))

    renderPage()

    expect(screen.getByText('Vérification de votre abonnement…')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Réserver à l’unité' })).toHaveProperty('disabled', true)
  })

  // ---------- Sans abonnement utilisable (UC04) ----------

  it('sans abonnement, ne propose que la réservation à l’unité', async () => {
    vi.mocked(createReservation).mockResolvedValue(reservation(false))
    renderPage()

    expect(await screen.findByText(/Vous n’avez pas d’abonnement valable pour cette activité/)).toBeTruthy()
    expect(screen.queryByRole('combobox', { name: 'Paiement' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Réserver à l’unité' }))

    expect(await screen.findByRole('heading', { name: 'Réservation confirmée' })).toBeTruthy()
    expect(createReservation).toHaveBeenCalledWith('s1', false)
    expect(screen.getByRole('status').textContent).toContain('à l’unité')
    expect(screen.getByRole('link', { name: /Voir mes séances/ }).getAttribute('href')).toBe('/mes-seances')
  })

  it.each([
    ['d’une autre activité', { activity_id: 'a2' }],
    ['sans crédit restant', { remaining_sessions: 0 }],
    ['expiré avant la séance', { end_date: '2099-01-09' }],
    ['pas encore activé', { status: 'pending_activation', start_date: null, end_date: null }],
  ] as const)('ne propose pas un abonnement %s', async (_case, overrides) => {
    vi.mocked(getMySubscriptions).mockResolvedValue([{ ...SUBSCRIPTION, ...overrides }])
    renderPage()

    expect(await screen.findByText(/Vous n’avez pas d’abonnement valable/)).toBeTruthy()
    expect(screen.queryByRole('combobox', { name: 'Paiement' })).toBeNull()
  })

  it('réserve à l’unité si les abonnements ne peuvent pas être vérifiés', async () => {
    vi.mocked(getMySubscriptions).mockRejectedValue(new Error('réseau'))
    renderPage()

    expect(await screen.findByText(/Impossible de vérifier votre abonnement/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Réserver à l’unité' })).toHaveProperty('disabled', false)
  })

  // ---------- Avec un abonnement utilisable (UC06) ----------

  it('affiche les crédits restants et réserve avec l’abonnement par défaut', async () => {
    vi.mocked(getMySubscriptions).mockResolvedValue([SUBSCRIPTION])
    vi.mocked(createReservation).mockResolvedValue(reservation(true))
    renderPage()

    expect(await screen.findByText('Votre abonnement : 9 séances restantes, valable jusqu\'au 01/03/2099.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Réserver avec mon abonnement' }))

    expect(await screen.findByRole('heading', { name: 'Réservation confirmée' })).toBeTruthy()
    expect(createReservation).toHaveBeenCalledWith('s1', true)
    expect(screen.getByRole('status').textContent).toContain('avec votre abonnement')
  })

  it('affiche un abonnement illimité', async () => {
    vi.mocked(getMySubscriptions).mockResolvedValue([{ ...SUBSCRIPTION, remaining_sessions: null }])
    renderPage()

    expect(await screen.findByText(/Votre abonnement : séances illimitées, valable/)).toBeTruthy()
  })

  it('laisse le client garder ses crédits et réserver à l’unité', async () => {
    vi.mocked(getMySubscriptions).mockResolvedValue([SUBSCRIPTION])
    vi.mocked(createReservation).mockResolvedValue(reservation(false))
    renderPage()
    await screen.findByText(/Votre abonnement/)

    fireEvent.click(screen.getByRole('combobox', { name: 'Paiement' }))
    fireEvent.click(screen.getByRole('option', { name: 'À l’unité' }))
    fireEvent.click(screen.getByRole('button', { name: 'Réserver à l’unité' }))

    expect(await screen.findByRole('heading', { name: 'Réservation confirmée' })).toBeTruthy()
    expect(createReservation).toHaveBeenCalledWith('s1', false)
  })

  // ---------- Erreurs ----------

  it('affiche la raison quand le backend refuse la réservation', async () => {
    vi.mocked(createReservation).mockRejectedValue(new ApiError(400, 'bad_request', 'Cette séance est complète'))
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Réserver à l’unité' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Cette séance est complète.')
    // le formulaire reste affiché pour réessayer
    expect(screen.getByRole('button', { name: 'Réserver à l’unité' })).toBeTruthy()
  })

  it('affiche un message quand la séance n’existe pas', () => {
    renderPage('inconnue')

    expect(screen.getByRole('heading', { name: 'Séance introuvable' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Réserver/ })).toBeNull()
  })
})
