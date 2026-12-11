import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { certificate } from '../test/certificateFixture'
import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { UserAccount } from '../types/auth'
import type { SessionPlanning } from '../types/sessionType'
import AdminDashboardPage from './AdminDashboardPage'

const session = (id: string, start: string, overrides: Partial<SessionPlanning> = {}): SessionPlanning => ({
  id,
  schedule_id: 'sch',
  activity_id: 'act',
  activity_name: 'Aquabike',
  start_datetime: start,
  end_datetime: start,
  capacity: 2,
  status: 'PLANNED',
  ...overrides,
})

const account = (role: UserAccount['role']): UserAccount => ({
  id: crypto.randomUUID(),
  first_name: 'A',
  last_name: 'B',
  email: 'a@b.be',
  birth_date: '2000-01-01',
  role,
})

/** Répond selon l'URL demandée, comme le ferait le backend. */
function mockApi(responses: Record<string, unknown>) {
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = String(input)
    if (!(url in responses)) return new Response(JSON.stringify({ code: 'not_found' }), { status: 404 })
    return new Response(JSON.stringify(responses[url]), { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const renderPage = (sessions: SessionPlanning[]) =>
  renderWithContext([{ path: 'admin', element: <AdminDashboardPage /> }], {
    context: { user: userWithRole('admin'), sessions },
    initialPath: '/admin',
  })

describe('AdminDashboardPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-09T14:00:00'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('affiche les chiffres de la semaine, les comptes et le remplissage des prochaines séances', async () => {
    mockApi({
      '/api/clients': [account('client'), account('client'), account('client')],
      '/api/users': [account('student'), account('student'), account('admin')],
      '/api/reservations/session/s1': [{}, {}], // complète (2 / 2)
      '/api/reservations/session/s2': [], // vide (0 / 2)
    })
    renderPage([
      session('s1', '2026-12-09T18:00:00', { activity_name: 'Aquagym' }),
      session('s2', '2026-12-10T10:00:00', { activity_name: 'Aquapower' }),
      session('s3', '2026-12-11T10:00:00', { status: 'CANCELED' }),
      session('s4', '2026-12-09T09:00:00'), // déjà passée
    ])

    const stats = screen.getByRole('region', { name: 'Chiffres clés' })
    expect(await within(stats).findByText('50 %')).toBeTruthy()
    expect(within(stats).getByText('2 prochaines séances, 1 complète(s)')).toBeTruthy()
    expect(within(stats).getByText('4 places sur 7 jours')).toBeTruthy()
    expect(await within(stats).findByText('2 étudiant(s), 1 admin(s)')).toBeTruthy()

    const table = screen.getByRole('table', { name: 'Prochaines séances et leur remplissage' })
    expect(within(table).getByText('Aquagym')).toBeTruthy()
    expect(within(table).getByText('0 / 2')).toBeTruthy()
    // les séances annulées ou passées ne sont pas dans « Prochaines séances »
    expect(within(table).getAllByRole('row')).toHaveLength(3) // en-tête + 2 séances
    expect(
      within(table).getByRole('link', { name: /^Gérer la séance Aquagym du / }).getAttribute('href'),
    ).toBe('/seances/s1')
  })

  it('reste utilisable si les comptes ne se chargent pas', async () => {
    mockApi({})
    renderPage([])

    expect((await screen.findAllByText('Chargement impossible')).length).toBe(2)
    expect(screen.getByText('Aucune séance prévue dans les 7 prochains jours.')).toBeTruthy()
  })

  // ---------- Certificats médicaux ----------

  it('compte les certificats à vérifier et montre les plus récents', async () => {
    mockApi({
      '/api/clients': [],
      '/api/users': [],
      '/api/certificates': [
        certificate({ first_name: 'Paul', last_name: 'Martin', created_at: '2026-12-09T10:00:00Z' }),
        certificate({ first_name: 'Lina', last_name: 'Petit', status: 'REJECTED', created_at: '2026-12-01T10:00:00Z' }),
        certificate({ status: 'ACCEPTED', created_at: '2026-12-02T10:00:00Z' }),
        certificate({ status: 'PENDING', created_at: '2026-10-01T10:00:00Z' }), // plus de 30 jours
        ...Array.from({ length: 3 }, () => certificate({ status: 'ACCEPTED', created_at: '2026-09-01T10:00:00Z' })),
      ],
    })
    renderPage([])

    const stats = screen.getByRole('region', { name: 'Chiffres clés' })
    expect(await within(stats).findByText('3 reçu(s) sur 30 jours, 1 refusé(s)')).toBeTruthy()
    expect(within(stats).getByText('2')).toBeTruthy() // 2 à vérifier

    const table = screen.getByRole('table', { name: 'Derniers certificats médicaux reçus' })
    expect(within(table).getAllByRole('row')).toHaveLength(6) // en-tête + 5 derniers
    expect(within(table).getByText('Paul Martin')).toBeTruthy()
    expect(within(table).getByText('Refusé')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Vérifier (2)' }).getAttribute('href')).toBe('/admin/certificats')
  })

  it('propose la liste complète quand rien n’est à vérifier', async () => {
    mockApi({ '/api/clients': [], '/api/users': [], '/api/certificates': [] })
    renderPage([])

    expect(await screen.findByText('Aucun certificat médical reçu pour le moment.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Tous les certificats' })).toBeTruthy()
  })

  it('reste utilisable si les certificats ne se chargent pas', async () => {
    mockApi({ '/api/clients': [], '/api/users': [] })
    renderPage([])

    expect(await screen.findByText('Impossible de charger les certificats pour le moment.')).toBeTruthy()
    expect(screen.getByText('Certificats indisponibles')).toBeTruthy()
    expect(screen.getByText('Impossible de charger les demandes de report pour le moment.')).toBeTruthy()
    expect(screen.getByText('Reports indisponibles')).toBeTruthy()
  })

  it('compte les demandes de report à vérifier et montre les plus récentes', async () => {
    mockApi({
      '/api/clients': [],
      '/api/users': [],
      '/api/certificates': [],
      '/api/subscription-deferrals': [
        {
          id: 'def-1',
          subscription_id: 'sub-1',
          user_id: 'u1',
          incapacity_start_date: '2026-12-08',
          incapacity_end_date: '2026-12-12',
          incapacity_days: 5,
          comment: null,
          file_name: 'certif.pdf',
          content_type: 'application/pdf',
          size_bytes: 1200,
          status: 'PENDING',
          reviewed_by: null,
          reviewed_at: null,
          created_at: '2026-12-09T10:00:00Z',
          first_name: 'Lucie',
          last_name: 'Bernard',
          email: 'lucie@kineline.be',
          activity_name: 'Aquagym',
          formula_description: '10 séances',
          subscription_start_date: '2026-11-01',
          subscription_end_date: '2027-01-24',
          subscription_status: 'active',
        },
      ],
    })
    renderPage([])

    const table = await screen.findByRole('table', { name: 'Dernières demandes de report reçues' })
    expect(within(table).getByText('Lucie Bernard')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Vérifier les reports (1)' }).getAttribute('href')).toBe(
      '/admin/reports',
    )
  })
})
