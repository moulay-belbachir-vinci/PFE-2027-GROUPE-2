import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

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

  // ---------- Annulation (UC08) ----------

  /** La prochaine réponse du backend (après la liste) : `status` avec `body` en JSON. */
  const nextResponse = (fetchMock: ReturnType<typeof mockFetch>, status: number, body: unknown) =>
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))

  it('annule une séance à venir après confirmation', async () => {
    const booked = reservation({ activity_name: 'Aquabike' })
    const fetchMock = mockFetch(200, [booked])
    renderPage()
    const upcoming = await screen.findByRole('table', { name: 'Séances à venir' })
    nextResponse(fetchMock, 200, { ...booked, status: 'CANCELED' })

    fireEvent.click(within(upcoming).getByRole('button', { name: /^Annuler la séance Aquabike du / }))
    fireEvent.click(within(upcoming).getByRole('button', { name: 'Confirmer' }))

    expect(await screen.findByText(/^Votre séance Aquabike du .* est annulée\.$/)).toBeTruthy()
    const [url, init] = fetchMock.mock.calls[1]
    expect(url).toBe(`/api/reservations/${booked.id}`)
    expect(init?.method).toBe('DELETE')
    // la séance est passée de « À venir » à l'historique
    expect(within(upcoming).queryByText('Aquabike')).toBeNull()
    expect(within(screen.getByRole('table', { name: 'Séances passées ou annulées' })).getByText('Annulée')).toBeTruthy()
  })

  it('n’annule rien si le client choisit « Garder »', async () => {
    const fetchMock = mockFetch(200, [reservation({})])
    renderPage()
    const upcoming = await screen.findByRole('table', { name: 'Séances à venir' })

    fireEvent.click(within(upcoming).getByRole('button', { name: /^Annuler la séance/ }))
    fireEvent.click(within(upcoming).getByRole('button', { name: 'Garder' }))

    expect(fetchMock).toHaveBeenCalledTimes(1) // seulement le chargement de la liste
    expect(within(upcoming).getByRole('button', { name: /^Annuler la séance/ })).toBeTruthy()
  })

  it('affiche la raison quand le backend refuse l’annulation', async () => {
    const fetchMock = mockFetch(200, [reservation({})])
    renderPage()
    const upcoming = await screen.findByRole('table', { name: 'Séances à venir' })
    nextResponse(fetchMock, 400, { code: 'bad_request', message: "Le délai d'annulation est dépassé" })

    fireEvent.click(within(upcoming).getByRole('button', { name: /^Annuler la séance/ }))
    fireEvent.click(within(upcoming).getByRole('button', { name: 'Confirmer' }))

    expect((await screen.findByRole('alert')).textContent).toBe("Le délai d'annulation est dépassé.")
    expect(within(upcoming).getByText('Aquabike')).toBeTruthy() // la séance reste à venir
  })

  it('ne propose plus d’annuler une fois le délai dépassé', async () => {
    // séance du soir : annulable jusqu'à 12h le jour même, et il est 13h
    vi.spyOn(Date, 'now').mockReturnValue(new Date('2099-01-10T13:00:00').getTime())
    mockFetch(200, [reservation({})])
    renderPage()
    const upcoming = await screen.findByRole('table', { name: 'Séances à venir' })

    expect(within(upcoming).getByText('Délai dépassé')).toBeTruthy()
    expect(within(upcoming).queryByRole('button', { name: /^Annuler la séance/ })).toBeNull()
    // seul un certificat médical permet encore d'annuler
    expect(within(upcoming).getByRole('button', { name: /^Envoyer un certificat médical/ })).toBeTruthy()
  })

  // ---------- Certificat médical ----------

  it('propose un certificat quand le délai d’annulation est dépassé et annule la séance à l’envoi', async () => {
    // séance du soir, il est 13h : délai dépassé
    vi.spyOn(Date, 'now').mockReturnValue(new Date('2099-01-10T13:00:00').getTime())
    const booked = reservation({ activity_name: 'Aquabike', with_subscription: true })
    const fetchMock = mockFetch(200, [booked])
    renderPage()
    const upcoming = await screen.findByRole('table', { name: 'Séances à venir' })
    expect(within(upcoming).getByText('Délai dépassé')).toBeTruthy()

    fireEvent.click(within(upcoming).getByRole('button', { name: /^Envoyer un certificat médical pour la séance Aquabike/ }))
    fireEvent.change(screen.getByLabelText(/^Certificat/), {
      target: { files: [new File(['%PDF-1.4'], 'certif.pdf', { type: 'application/pdf' })] },
    })
    nextResponse(fetchMock, 201, { id: 'c1', status: 'PENDING' })
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer le certificat' }))

    expect(await screen.findByText(/^Certificat envoyé : votre séance Aquabike du .* est annulée et rendue à votre abonnement\.$/)).toBeTruthy()
    expect(fetchMock.mock.calls[1][0]).toBe('/api/certificates')
    expect(within(upcoming).queryByText('Aquabike')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Justifier mon absence' })).toBeNull()
  })

  it('propose un certificat pour une séance passée encore confirmée', async () => {
    mockFetch(200, [
      reservation({ activity_name: 'Aquagym', start_datetime: '2020-01-10T18:00:00', end_datetime: '2020-01-10T19:00:00' }),
      reservation({ activity_name: 'Natation', status: 'CANCELED', start_datetime: '2020-01-11T18:00:00' }),
    ])
    renderPage()
    const history = await screen.findByRole('table', { name: 'Séances passées ou annulées' })

    expect(within(history).getAllByRole('button', { name: /^Envoyer un certificat médical/ })).toHaveLength(1)
    expect(within(history).getByRole('button', { name: /Aquagym/ })).toBeTruthy()
  })
})
