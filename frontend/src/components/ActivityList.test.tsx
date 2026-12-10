import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import type { ActivitySchedule } from '../types/scheduleType'
import ActivityList from './ActivityList'

const activities: ActivitySchedule[] = [
  {
    activity_id: 'a1',
    activity_name: 'Kiné du sport',
    schedules: [
      { id: 's1', activity_id: 'a1', day_of_week: 1, start_time: '09:00:00', end_time: '10:00:00', active: true },
    ],
  },
  { activity_id: 'a2', activity_name: 'Rééducation', schedules: [] },
]

describe('ActivityList', () => {
  it('affiche le nom de chaque activité', () => {
    render(<MemoryRouter><ActivityList activities={activities} user={null} onScheduleDelete={vi.fn()} onScheduleAdd={vi.fn()} /></MemoryRouter>)

    expect(screen.getByRole('heading', { name: 'Kiné du sport' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Rééducation' })).toBeTruthy()
  })

  it('affiche les horaires au format HH:MM', () => {
    render(<MemoryRouter><ActivityList activities={activities} user={null} onScheduleDelete={vi.fn()} onScheduleAdd={vi.fn()} /></MemoryRouter>)

    expect(screen.getByText('Lundi')).toBeTruthy()
    expect(screen.getByText('09:00 – 10:00')).toBeTruthy()
  })

  it("indique qu'une activité n'a aucun horaire", () => {
    render(<MemoryRouter><ActivityList activities={activities} user={null} onScheduleDelete={vi.fn()} onScheduleAdd={vi.fn()} /></MemoryRouter>)

    expect(screen.getByText('Aucun horaire disponible.')).toBeTruthy()
  })

  it("n'affiche rien sans activité", () => {
    const { container } = render(<MemoryRouter><ActivityList activities={[]} user={null} onScheduleDelete={vi.fn()} onScheduleAdd={vi.fn()} /></MemoryRouter>)

    expect(container.querySelector('h2')).toBeNull()
  })
})
