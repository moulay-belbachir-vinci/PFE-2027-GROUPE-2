import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { Role } from '../types/auth'
import type { ActivitySchedule } from '../types/scheduleType'
import ActivitiesPage from './ActivitiesPage'

const activities: ActivitySchedule[] = [
  { activity_id: 'aquabike', activity_name: 'Aquabike', schedules: [] },
  { activity_id: 'aquagym', activity_name: 'Aquagym', schedules: [] },
]

const renderActivities = (role: Role | null, initialPath = '/activities', onScheduleAdd = vi.fn()) =>
  renderWithContext([{ path: 'activities', element: <ActivitiesPage /> }], {
    context: { user: role ? userWithRole(role) : null, activities, onScheduleAdd },
    initialPath,
  })

describe('ActivitiesPage', () => {
  it("l'admin ouvre la popup « Ajouter un créneau » sans changer de page", () => {
    const { router } = renderActivities('admin')

    fireEvent.click(screen.getByRole('button', { name: /Ajouter un créneau/ }))

    expect(screen.getByRole('dialog', { name: 'Ajouter un créneau' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/activities')
    expect(router.state.location.search).toBe('?creneau=')
  })

  it('envoie le créneau choisi', async () => {
    const onScheduleAdd = vi.fn().mockResolvedValue(undefined)
    renderActivities('admin', '/activities?creneau', onScheduleAdd)

    fireEvent.click(screen.getByRole('combobox', { name: 'Jour' }))
    fireEvent.click(screen.getByRole('option', { name: 'Mercredi' }))
    fireEvent.change(screen.getByLabelText('Heure de début'), { target: { value: '09:00' } })
    fireEvent.change(screen.getByLabelText('Heure de fin'), { target: { value: '10:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter le créneau' }))

    await waitFor(() =>
      expect(onScheduleAdd).toHaveBeenCalledWith({
        id_activity: 'aquabike',
        day_of_week: 3,
        start_time: '09:00',
        end_time: '10:00',
      }),
    )
  })

  it("refuse une heure de fin avant l'heure de début, sans rien envoyer", () => {
    const onScheduleAdd = vi.fn()
    renderActivities('admin', '/activities?creneau', onScheduleAdd)

    fireEvent.change(screen.getByLabelText('Heure de début'), { target: { value: '12:00' } })
    fireEvent.change(screen.getByLabelText('Heure de fin'), { target: { value: '11:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter le créneau' }))

    expect(screen.getByText("L'heure de fin doit être après l'heure de début.")).toBeTruthy()
    expect(onScheduleAdd).not.toHaveBeenCalled()
  })

  it('affiche le message du backend quand l’ajout échoue', async () => {
    const onScheduleAdd = vi.fn().mockRejectedValue(new Error('Ce créneau chevauche un créneau existant.'))
    renderActivities('admin', '/activities?creneau', onScheduleAdd)

    fireEvent.change(screen.getByLabelText('Heure de début'), { target: { value: '09:00' } })
    fireEvent.change(screen.getByLabelText('Heure de fin'), { target: { value: '10:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter le créneau' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Ce créneau chevauche un créneau existant.')
  })

  it("« Annuler » ferme la popup et retire ?creneau de l'adresse", () => {
    const { router } = renderActivities('admin', '/activities?creneau')

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(router.state.location.search).toBe('')
  })

  it.each(['client', 'student', null] as const)('ne montre ni le bouton ni la popup à un %s', (role) => {
    renderActivities(role, '/activities?creneau')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: /Ajouter un créneau/ })).toBeNull()
  })
})
