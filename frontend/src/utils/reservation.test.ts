import { describe, expect, it } from 'vitest'

import { ApiError } from '../services/apiClient'
import type { Subscription } from '../types/subscription'
import { canCancel, cancelDeadline, formatDay, formatTime, reservationErrorMessage, usableSubscription } from './reservation'

/** Date locale -> "2026-12-10T12:00:00" (même format que le backend, sans fuseau). */
const local = (date: Date) => {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}:00`
}

describe('formatDay et formatTime', () => {
  it('affichent la date et l’heure en français', () => {
    expect(formatDay('2026-12-10T18:30:00')).toBe('jeudi 10 décembre')
    expect(formatTime('2026-12-10T18:30:00')).toBe('18:30')
  })
})

describe('cancelDeadline', () => {
  it.each([
    ['2026-12-10T18:30:00', '2026-12-10T12:00:00'], // soir -> le jour même à 12h
    ['2026-12-10T12:00:00', '2026-12-10T12:00:00'], // 12h pile compte comme l'après-midi
    ['2026-12-10T09:45:00', '2026-12-09T20:00:00'], // matin -> la veille à 20h
    ['2026-12-01T09:00:00', '2026-11-30T20:00:00'], // la veille peut être le mois d'avant
  ])('séance du %s -> annulable jusqu’au %s', (start, expected) => {
    expect(local(cancelDeadline(start))).toBe(expected)
  })
})

describe('canCancel', () => {
  const start = '2026-12-10T18:30:00' // limite : le 10 à 12h

  it.each([
    ['2026-12-09T23:00:00', true],
    ['2026-12-10T12:00:00', true], // à l'heure limite pile, c'est encore possible
    ['2026-12-10T12:01:00', false],
    ['2026-12-11T08:00:00', false],
  ])('à %s -> %s', (now, expected) => {
    expect(canCancel(start, new Date(now).getTime())).toBe(expected)
  })
})

describe('usableSubscription', () => {
  const subscription: Subscription = {
    id: 'sub1',
    user_id: 'u1',
    formula_id: 'f1',
    activity_id: 'aquabike',
    price_paid_cents: 11000,
    remaining_sessions: 3,
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    status: 'active',
    created_at: '2026-12-01T10:00:00Z',
    activity_name: 'Aquabike',
    formula_description: '10 séances (15 semaines)',
  }
  const find = (overrides: Partial<Subscription>, start = '2026-12-10T18:30:00') =>
    usableSubscription([{ ...subscription, ...overrides }], 'aquabike', start)

  it('trouve l’abonnement actif de l’activité, valable ce jour-là', () => {
    expect(find({})?.id).toBe('sub1')
  })

  it.each([
    ['le premier jour', '2026-12-01T09:00:00'],
    ['le dernier jour', '2026-12-31T20:15:00'],
  ])('est valable %s', (_day, start) => {
    expect(find({}, start)).toBeDefined()
  })

  it.each([
    ['une autre activité', { activity_id: 'aquagym' }],
    ['plus de crédit', { remaining_sessions: 0 }],
    ['terminé', { status: 'ended' }],
  ] as const)('refuse : %s', (_case, overrides) => {
    expect(find(overrides)).toBeUndefined()
  })

  it.each([
    ['avant le début', '2026-11-30T18:30:00'],
    ['après la fin', '2027-01-01T09:00:00'],
  ])('refuse une séance %s de l’abonnement', (_when, start) => {
    expect(find({}, start)).toBeUndefined()
  })

  // slide 16 : le crédit en attente prend le relais quand l'abonnement actif est épuisé ou expiré
  const pending: Subscription = { ...subscription, id: 'sub2', status: 'pending_activation', start_date: null, end_date: null }

  it('propose le crédit en attente quand il n’y a pas d’abonnement actif', () => {
    expect(usableSubscription([pending], 'aquabike', '2026-12-10T18:30:00')?.id).toBe('sub2')
  })

  it('propose le crédit en attente quand l’abonnement actif est épuisé', () => {
    const usedUp = { ...subscription, remaining_sessions: 0 }
    expect(usableSubscription([usedUp, pending], 'aquabike', '2026-12-10T18:30:00')?.id).toBe('sub2')
  })

  it('ne propose pas le crédit en attente tant que l’abonnement actif reste utilisable', () => {
    // actif encore valable aujourd'hui (fin en 2099), mais la séance tombe après sa fin
    const stillValid = { ...subscription, end_date: '2099-01-01' }
    expect(usableSubscription([stillValid, pending], 'aquabike', '2099-06-01T18:30:00')).toBeUndefined()
  })

  it('ne trouve rien sans abonnement', () => {
    expect(usableSubscription([], 'aquabike', '2026-12-10T18:30:00')).toBeUndefined()
  })
})

describe('reservationErrorMessage', () => {
  it('reprend la raison donnée par le backend pour une règle refusée (400)', () => {
    const error = new ApiError(400, 'bad_request', 'Cette séance est complète')

    expect(reservationErrorMessage(error)).toBe('Cette séance est complète.')
  })

  it.each([
    [403, "Vous n'avez pas le droit de faire cette action."],
    [404, "Cette séance ou cette réservation n'existe plus."],
    [500, 'Action impossible pour le moment, réessayez plus tard.'],
  ])('ne montre pas le message brut de l’API pour un %i', (status, expected) => {
    expect(reservationErrorMessage(new ApiError(status, 'code', 'message technique'))).toBe(expected)
  })

  it('donne un message générique pour une erreur réseau', () => {
    expect(reservationErrorMessage(new Error('Failed to fetch'))).toBe(
      'Action impossible pour le moment, réessayez plus tard.',
    )
  })
})
