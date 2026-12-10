import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { ActivitySchedule } from '../types/scheduleType'
import ScheduleForm from './ScheduleForm'

const activities: ActivitySchedule[] = [
  {
    activity_id: 'bike',
    activity_name: 'Aquabike',
    schedules: [
      { id: '1', activity_id: 'bike', day_of_week: 1, start_time: '18:30:00', end_time: '19:15:00', active: true },
      { id: '2', activity_id: 'bike', day_of_week: 1, start_time: '19:30:00', end_time: '20:15:00', active: true },
    ],
  },
]

const choose = (field: string, option: string) => {
  fireEvent.click(screen.getByRole('combobox', { name: field }))
  fireEvent.click(screen.getByRole('option', { name: option }))
}
const time = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).value

describe('ScheduleForm', () => {
  it('place le créneau après le dernier du jour, avec la pause choisie', () => {
    render(<ScheduleForm activities={activities} onScheduleAdd={vi.fn()} />)

    expect(screen.getByText(/Dernier créneau ce jour-là : 19:30 – 20:15/)).toBeTruthy()
    choose('Placement', 'Après une pause de 15 min')

    expect(time('Heure de début')).toBe('20:30')
    expect(time('Heure de fin')).toBe('21:15')
  })

  it('« sans pause » enchaîne sur le dernier créneau', () => {
    render(<ScheduleForm activities={activities} onScheduleAdd={vi.fn()} />)

    choose('Placement', 'Juste après, sans pause')

    expect(time('Heure de début')).toBe('20:15')
    expect(time('Heure de fin')).toBe('21:00')
  })

  it("n'affiche pas le placement un jour sans créneau", () => {
    render(<ScheduleForm activities={activities} onScheduleAdd={vi.fn()} />)

    choose('Jour', 'Mardi')

    expect(screen.queryByRole('combobox', { name: 'Placement' })).toBeNull()
  })

  it('une heure tapée à la main repasse en « Je choisis les heures »', () => {
    render(<ScheduleForm activities={activities} onScheduleAdd={vi.fn()} />)

    choose('Placement', 'Après une pause de 15 min')
    fireEvent.change(screen.getByLabelText('Heure de début'), { target: { value: '20:40' } })

    expect(screen.getByRole('combobox', { name: 'Placement' }).textContent).toBe('Je choisis les heures')
    expect(time('Heure de fin')).toBe('21:15')
  })
})
