import { describe, expect, it } from 'vitest'

import { mockFetch, sentHeaders } from '../test/mockFetch'
import type { Participant, Reservation } from '../types/reservation'
import { ApiError } from './apiClient'
import {
  cancelReservation,
  cancelSession,
  createReservation,
  createReservationAsAdmin,
  getMyReservations,
  getSessionParticipants,
} from './reservations'
import { setToken } from './tokenStorage'

const SESSION_ID = '0190a7c2-0000-7000-8000-00000000000a'
const USER_ID = '0190a7c2-0000-7000-8000-000000000001'

const reservation: Reservation = {
  id: '0190a7c2-0000-7000-8000-00000000000b',
  user_id: USER_ID,
  session_id: SESSION_ID,
  with_subscription: false,
  status: 'CONFIRMED',
  created_at: '2026-12-01T10:00:00Z',
  activity_name: 'Aquabike',
  start_datetime: '2026-12-10T18:30:00',
  end_datetime: '2026-12-10T19:15:00',
}

describe('getMyReservations', () => {
  it('renvoie les réservations de GET /api/reservations/me avec le token', async () => {
    setToken('abc.def.ghi')
    const fetchMock = mockFetch(200, [reservation])

    await expect(getMyReservations()).resolves.toEqual([reservation])
    expect(fetchMock.mock.calls[0][0]).toBe('/api/reservations/me')
    expect(sentHeaders(fetchMock).get('Authorization')).toBe('Bearer abc.def.ghi')
  })
})

describe('createReservation', () => {
  it.each([false, true])('envoie la séance en POST /api/reservations (abonnement : %s)', async (withSubscription) => {
    const created = { ...reservation, with_subscription: withSubscription }
    const fetchMock = mockFetch(201, created)

    await expect(createReservation(SESSION_ID, withSubscription)).resolves.toEqual(created)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/reservations')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual({ session_id: SESSION_ID, with_subscription: withSubscription })
    expect(sentHeaders(fetchMock).get('Content-Type')).toBe('application/json')
  })

  it('lève une ApiError 400 avec la raison du backend', async () => {
    mockFetch(400, { code: 'bad_request', message: 'Cette séance est complète' })

    const error = await createReservation(SESSION_ID, false).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 400, message: 'Cette séance est complète' })
  })
})

describe('cancelReservation', () => {
  it('annule en DELETE /api/reservations/:id et renvoie la réservation annulée', async () => {
    const canceled = { ...reservation, status: 'CANCELED' }
    const fetchMock = mockFetch(200, canceled)

    await expect(cancelReservation(reservation.id)).resolves.toEqual(canceled)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`/api/reservations/${reservation.id}`)
    expect(init?.method).toBe('DELETE')
  })

  it.each([
    [400, 'bad_request'], // délai dépassé ou déjà annulée
    [403, 'forbidden'],
    [404, 'not_found'],
  ])('lève une ApiError %i (%s)', async (status, code) => {
    mockFetch(status, { code, message: 'Refusé' })

    await expect(cancelReservation(reservation.id)).rejects.toMatchObject({ status, code })
  })
})

describe('getSessionParticipants', () => {
  it('renvoie les inscrits de GET /api/reservations/session/:session_id', async () => {
    const participant: Participant = {
      reservation_id: reservation.id,
      user_id: USER_ID,
      first_name: 'Marc',
      last_name: 'Dupont',
      email: 'marc@exemple.be',
      with_subscription: true,
      paid: false,
    }
    const fetchMock = mockFetch(200, [participant])

    await expect(getSessionParticipants(SESSION_ID)).resolves.toEqual([participant])
    expect(fetchMock.mock.calls[0][0]).toBe(`/api/reservations/session/${SESSION_ID}`)
  })

  it("lève une ApiError 403 quand l'utilisateur n'est pas admin", async () => {
    mockFetch(403, { code: 'forbidden', message: 'Refusé' })

    await expect(getSessionParticipants(SESSION_ID)).rejects.toMatchObject({ status: 403 })
  })
})

describe('createReservationAsAdmin', () => {
  it('envoie le client et la séance en POST /api/reservations/admin', async () => {
    const fetchMock = mockFetch(201, reservation)

    await expect(createReservationAsAdmin(USER_ID, SESSION_ID, true)).resolves.toEqual(reservation)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/reservations/admin')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual({ user_id: USER_ID, session_id: SESSION_ID, with_subscription: true })
  })
})

describe('cancelSession', () => {
  it('annule en DELETE /api/reservations/session/:session_id et renvoie le nombre de réservations annulées', async () => {
    const fetchMock = mockFetch(200, { canceled_reservations: 3 })

    await expect(cancelSession(SESSION_ID)).resolves.toEqual({ canceled_reservations: 3 })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`/api/reservations/session/${SESSION_ID}`)
    expect(init?.method).toBe('DELETE')
  })
})
