import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { certificate } from '../test/certificateFixture'
import { mockFetch } from '../test/mockFetch'
import { renderWithContext, userWithRole } from '../test/renderWithContext'
import AdminCertificatesPage from './AdminCertificatesPage'

const renderPage = () =>
  renderWithContext([{ path: 'admin/certificats', element: <AdminCertificatesPage /> }], {
    context: { user: userWithRole('admin') },
    initialPath: '/admin/certificats',
  })

/** La prochaine réponse du backend : `status` avec `body` en JSON. */
const nextResponse = (fetchMock: ReturnType<typeof mockFetch>, status: number, body: unknown) =>
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))

describe('AdminCertificatesPage', () => {
  it('affiche par défaut les certificats à vérifier', async () => {
    const fetchMock = mockFetch(200, [certificate({ first_name: 'Paul', last_name: 'Martin' })])
    renderPage()

    const table = await screen.findByRole('table', { name: 'Certificats médicaux' })
    expect(within(table).getByText('Paul Martin')).toBeTruthy()
    expect(within(table).getByText('Aquabike')).toBeTruthy()
    expect(fetchMock.mock.calls[0][0]).toBe('/api/certificates?status=PENDING')
  })

  it('affiche un message si la liste est vide', async () => {
    mockFetch(200, [])
    renderPage()
    expect(await screen.findByText('Aucun certificat à vérifier.')).toBeTruthy()
  })

  it('affiche une erreur lisible si le chargement échoue', async () => {
    mockFetch(500, { code: 'internal_error', message: 'boom' })
    renderPage()
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Impossible de charger les certificats pour le moment, réessayez plus tard.',
    )
  })

  it('accepte un certificat', async () => {
    const pending = certificate({ first_name: 'Paul', last_name: 'Martin' })
    const fetchMock = mockFetch(200, [pending])
    renderPage()
    const table = await screen.findByRole('table', { name: 'Certificats médicaux' })
    nextResponse(fetchMock, 200, { ...pending, status: 'ACCEPTED' })

    fireEvent.click(within(table).getByRole('button', { name: 'Accepter le certificat de Paul Martin' }))

    expect(await screen.findByText(/^Certificat de Paul Martin accepté/)).toBeTruthy()
    expect(within(table).getByText('Accepté')).toBeTruthy()
    const [url, init] = fetchMock.mock.calls[1]
    expect(url).toBe(`/api/certificates/${pending.id}`)
    expect(JSON.parse(init?.body as string)).toEqual({ status: 'ACCEPTED' })
  })

  it('demande une confirmation avant de refuser', async () => {
    const pending = certificate({ first_name: 'Paul', last_name: 'Martin' })
    const fetchMock = mockFetch(200, [pending])
    renderPage()
    const table = await screen.findByRole('table', { name: 'Certificats médicaux' })
    nextResponse(fetchMock, 200, { ...pending, status: 'REJECTED' })

    fireEvent.click(within(table).getByRole('button', { name: 'Refuser le certificat de Paul Martin' }))
    expect(fetchMock).toHaveBeenCalledTimes(1) // rien n'est encore envoyé
    expect(within(table).getByText('La réservation sera rétablie et le crédit repris.')).toBeTruthy()
    fireEvent.click(within(table).getByRole('button', { name: 'Confirmer le refus' }))

    expect(await screen.findByText(/^Certificat de Paul Martin refusé : la réservation .* est rétablie\.$/)).toBeTruthy()
    expect(within(table).getByText('Refusé')).toBeTruthy()
    expect(JSON.parse(fetchMock.mock.calls[1][1]?.body as string)).toEqual({ status: 'REJECTED' })
  })

  it('affiche la raison si le backend refuse la décision', async () => {
    const pending = certificate()
    const fetchMock = mockFetch(200, [pending])
    renderPage()
    const table = await screen.findByRole('table', { name: 'Certificats médicaux' })
    nextResponse(fetchMock, 400, { code: 'bad_request', message: 'Ce certificat a déjà été vérifié' })

    fireEvent.click(within(table).getByRole('button', { name: /^Accepter le certificat/ }))

    expect((await screen.findByRole('alert')).textContent).toBe('Ce certificat a déjà été vérifié.')
  })
})
