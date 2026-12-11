import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import type { ActivitySchedule } from '../types/scheduleType'
import ActivityCatalog from './ActivityCatalog'

const schedule = (id: string, activity_id: string, day: number, start: string) => ({
  id,
  activity_id,
  day_of_week: day,
  start_time: start,
  end_time: '23:00:00',
  active: true,
})

const activities: ActivitySchedule[] = [
  { activity_id: 'gym', activity_name: 'Aquagym', schedules: [schedule('1', 'gym', 2, '09:45:00'), schedule('2', 'gym', 2, '10:30:00')] },
  { activity_id: 'bike', activity_name: 'Aquabike', schedules: [schedule('3', 'bike', 1, '18:30:00'), schedule('4', 'bike', 6, '09:00:00')] },
]

/** Le backend répond les formules de chaque activité d'après l'URL. */
function mockFormulas() {
  const byActivity: Record<string, unknown[]> = {
    gym: [{ id: 'f1', activity_id: 'gym', description: '10 séances', session_count: 10, price_cents: 10500, active: true }],
    bike: [],
  }
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (url) => {
      const id = String(url).split('/')[3]
      return new Response(JSON.stringify(byActivity[id] ?? []), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }),
  )
}

const renderCatalog = () =>
  render(
    <MemoryRouter>
      <ActivityCatalog activities={activities} />
    </MemoryRouter>,
  )

const card = (name: string) => screen.getByRole('heading', { name, level: 2 }).closest('article') as HTMLElement

describe('ActivityCatalog', () => {
  it('affiche une carte par cours, avec ses horaires par jour et son prix d’appel', async () => {
    mockFormulas()
    renderCatalog()

    expect(within(card('Aquagym')).getByText('Mardi')).toBeTruthy()
    expect(within(card('Aquagym')).getByText('09:45 · 10:30')).toBeTruthy()
    expect(await within(card('Aquagym')).findByText('105 €')).toBeTruthy()
    // pas de formule à nombre de séances : pas de prix
    expect(within(card('Aquabike')).queryByText(/dès/)).toBeNull()
    expect(screen.getByText('2 cours correspondent')).toBeTruthy()
  })

  it('« Samedi » ne garde que les cours et les horaires du samedi', async () => {
    mockFormulas()
    renderCatalog()

    fireEvent.click(screen.getByRole('button', { name: 'Samedi' }))

    expect(screen.queryByRole('heading', { name: 'Aquagym' })).toBeNull()
    expect(within(card('Aquabike')).getByText('Samedi')).toBeTruthy()
    expect(within(card('Aquabike')).queryByText('Lundi')).toBeNull()
    expect(screen.getByText('1 cours correspond')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Samedi' }).getAttribute('aria-pressed')).toBe('true')
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
  })

  it('le dit quand aucun cours ne correspond', async () => {
    mockFormulas()
    renderCatalog()

    fireEvent.click(screen.getByRole('button', { name: 'Midi' }))

    expect(screen.getByText("Aucun cours sur ce moment pour l'instant.")).toBeTruthy()
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
  })
})
