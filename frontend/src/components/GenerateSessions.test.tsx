import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ActivitySchedule } from '../types/scheduleType'
import GenerateSessions from './GenerateSessions'

const activities: ActivitySchedule[] = [
  {
    activity_id: 'aquabike',
    activity_name: 'Aquabike',
    schedules: [{ id: 's1', activity_id: 'aquabike', day_of_week: 1, start_time: '18:30:00', end_time: '19:15:00', active: true }],
  },
  {
    activity_id: 'aquagym',
    activity_name: 'Aquagym',
    schedules: [{ id: 's2', activity_id: 'aquagym', day_of_week: 2, start_time: '09:45:00', end_time: '10:30:00', active: true }],
  },
]

/** Le backend répond `statuses[i]` à la i-ème requête (201 = séances créées). */
function mockBackend(...statuses: number[]) {
  const fetchMock = vi.fn<typeof fetch>()
  for (const status of statuses) {
    fetchMock.mockResolvedValueOnce(
      new Response(status === 201 ? null : JSON.stringify({ code: 'forbidden', message: 'non' }), { status }),
    )
  }
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const sentBodies = (fetchMock: ReturnType<typeof mockBackend>) =>
  fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)))

const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Générer les séances' }))

describe('GenerateSessions', () => {
  beforeEach(() => {
    // mercredi 9 décembre 2026 : période par défaut du 09/12 au 05/01 (4 semaines)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-09T14:00:00'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('propose toutes les activités sur 4 semaines et annonce le nombre de séances', () => {
    render(<GenerateSessions activities={activities} sessions={[]} />)

    expect(field('Du').value).toBe('2026-12-09')
    expect(field('Au').value).toBe('2027-01-05')
    expect(field('Places par séance').value).toBe('16')
    expect(screen.getByRole('combobox', { name: 'Activités' }).textContent).toContain('Toutes les activités')
    // 4 lundis + 4 mardis entre le 09/12 et le 05/01
    expect(screen.getByText('8 nouvelles séances')).toBeTruthy()
  })

  it('envoie une requête par activité puis prévient la page', async () => {
    const fetchMock = mockBackend(201, 201)
    const onGenerated = vi.fn()
    render(<GenerateSessions activities={activities} sessions={[]} onGenerated={onGenerated} />)

    fireEvent.change(field('Places par séance'), { target: { value: '12' } })
    submit()

    expect(await screen.findByText(/^Planning généré du 09\/12\/2026 au 05\/01\/2027 : 8 séances ajoutées/)).toBeTruthy()
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/planning', '/api/planning'])
    expect(sentBodies(fetchMock)).toEqual([
      { activity_id: 'aquabike', start_date: '2026-12-09', end_date: '2027-01-05', capacity: 12 },
      { activity_id: 'aquagym', start_date: '2026-12-09', end_date: '2027-01-05', capacity: 12 },
    ])
    expect(onGenerated).toHaveBeenCalledOnce()
  })

  it('refuse une période à l’envers et une capacité invalide, sans appeler le backend', () => {
    const fetchMock = mockBackend()
    render(<GenerateSessions activities={activities} sessions={[]} />)

    fireEvent.change(field('Au'), { target: { value: '2026-12-01' } })
    fireEvent.change(field('Places par séance'), { target: { value: '0' } })
    submit()

    expect(screen.getByText('La date de fin doit être après la date de début.')).toBeTruthy()
    expect(screen.getByText('Entrez un nombre entier supérieur à 0.')).toBeTruthy()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('dit quelles activités sont passées quand une requête échoue', async () => {
    mockBackend(201, 403)
    const onGenerated = vi.fn()
    render(<GenerateSessions activities={activities} sessions={[]} onGenerated={onGenerated} />)

    submit()

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Seul un admin peut générer le planning. Les séances de Aquabike ont quand même été générées.',
    )
    // le planning est quand même rechargé : Aquabike a de nouvelles séances
    expect(onGenerated).toHaveBeenCalledOnce()
  })

  it('affiche « Annuler » seulement si la page le demande (popup)', () => {
    const onCancel = vi.fn()
    render(<GenerateSessions activities={activities} sessions={[]} onCancel={onCancel} />)

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(onCancel).toHaveBeenCalledOnce()
  })
})
