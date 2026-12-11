import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { mockFetch } from '../test/mockFetch'
import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { SubscriptionDeferral } from '../types/subscriptionDeferral'
import AdminDeferralsPage from './AdminDeferralsPage'

const deferral = (overrides: Partial<SubscriptionDeferral> = {}): SubscriptionDeferral => ({
  id: 'def-1',
  subscription_id: 'sub-1',
  user_id: 'user-1',
  incapacity_start_date: '2026-12-10',
  incapacity_end_date: '2026-12-19',
  incapacity_days: 10,
  comment: 'Entorse cheville',
  file_name: 'certif.pdf',
  content_type: 'application/pdf',
  size_bytes: 2048,
  status: 'PENDING',
  reviewed_by: null,
  reviewed_at: null,
  created_at: '2026-12-10T09:00:00Z',
  first_name: 'Paul',
  last_name: 'Martin',
  email: 'paul@kineline.be',
  activity_name: 'Aquagym',
  formula_description: '10 séances (15 semaines)',
  subscription_start_date: '2026-11-01',
  subscription_end_date: '2027-01-24',
  subscription_status: 'active',
  ...overrides,
})

const renderPage = () =>
  renderWithContext([{ path: 'admin/reports', element: <AdminDeferralsPage /> }], {
    context: { user: userWithRole('admin') },
    initialPath: '/admin/reports',
  })

const nextResponse = (fetchMock: ReturnType<typeof mockFetch>, status: number, body: unknown) =>
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))

describe('AdminDeferralsPage', () => {
  it('affiche par défaut les demandes de report à vérifier', async () => {
    const fetchMock = mockFetch(200, [deferral()])
    renderPage()

    const table = await screen.findByRole('table', { name: 'Demandes de report d’abonnement' })
    expect(within(table).getByText('Paul Martin')).toBeTruthy()
    expect(within(table).getByText('Aquagym')).toBeTruthy()
    expect(within(table).getByText('Du 10/12/2026 au 19/12/2026 (10 jours)')).toBeTruthy()
    expect(within(table).getByText('« Entorse cheville »')).toBeTruthy()
    expect(fetchMock.mock.calls[0][0]).toBe('/api/subscription-deferrals?status=PENDING')
  })

  it('affiche un message si la liste est vide', async () => {
    mockFetch(200, [])
    renderPage()
    expect(await screen.findByText('Aucune demande de report à vérifier.')).toBeTruthy()
  })

  it('affiche une erreur si le chargement échoue', async () => {
    mockFetch(500, { code: 'internal_error', message: 'boom' })
    renderPage()
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Impossible de charger les demandes de report pour le moment, réessayez plus tard.',
    )
  })

  it('approuve une demande et affiche la nouvelle date de fin', async () => {
    const pending = deferral()
    const fetchMock = mockFetch(200, [pending])
    renderPage()
    const table = await screen.findByRole('table', { name: 'Demandes de report d’abonnement' })
    nextResponse(fetchMock, 200, {
      ...pending,
      status: 'APPROVED',
      subscription_end_date: '2027-02-03',
    })

    fireEvent.click(within(table).getByRole('button', { name: 'Approuver la demande de Paul Martin' }))

    expect(
      await screen.findByText(
        'Demande de Paul Martin approuvée : abonnement Aquagym prolongé de 10 jours (jusqu’au 03/02/2027).',
      ),
    ).toBeTruthy()
    expect(within(table).getByText('Approuvée')).toBeTruthy()
    const [url, init] = fetchMock.mock.calls[1]
    expect(url).toBe(`/api/subscription-deferrals/${pending.id}`)
    expect(JSON.parse(init?.body as string)).toEqual({ status: 'APPROVED' })
  })

  it('demande confirmation avant de refuser', async () => {
    const pending = deferral()
    const fetchMock = mockFetch(200, [pending])
    renderPage()
    const table = await screen.findByRole('table', { name: 'Demandes de report d’abonnement' })
    nextResponse(fetchMock, 200, { ...pending, status: 'REJECTED' })

    fireEvent.click(within(table).getByRole('button', { name: 'Refuser la demande de Paul Martin' }))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(
      within(table).getByText('L’abonnement ne sera pas prolongé et le client sera notifié.'),
    ).toBeTruthy()

    fireEvent.click(within(table).getByRole('button', { name: 'Confirmer le refus' }))

    expect(
      await screen.findByText(
        'Demande de Paul Martin refusée : l’abonnement Aquagym reste inchangé.',
      ),
    ).toBeTruthy()
    expect(within(table).getByText('Refusée')).toBeTruthy()
    expect(JSON.parse(fetchMock.mock.calls[1][1]?.body as string)).toEqual({ status: 'REJECTED' })
  })

  it('affiche la raison si le backend refuse la décision', async () => {
    const pending = deferral()
    const fetchMock = mockFetch(200, [pending])
    renderPage()
    const table = await screen.findByRole('table', { name: 'Demandes de report d’abonnement' })
    nextResponse(fetchMock, 409, {
      code: 'conflict',
      message: "L'abonnement n'est plus actif et ne peut plus être prolongé",
    })

    fireEvent.click(within(table).getByRole('button', { name: /^Approuver la demande/ }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      "L'abonnement n'est plus actif et ne peut plus être prolongé.",
    )
  })
})
