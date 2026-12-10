import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { Role } from '../types/auth'
import type { ActivitySchedule } from '../types/scheduleType'
import ActivitiesPage from './ActivitiesPage'

const activities: ActivitySchedule[] = [
  {
    activity_id: 'aquabike',
    activity_name: 'Aquabike',
    schedules: [{ id: 's1', activity_id: 'aquabike', day_of_week: 1, start_time: '18:30:00', end_time: '19:15:00', active: true }],
  },
  { activity_id: 'aquagym', activity_name: 'Aquagym', schedules: [] },
]

const renderActivities = (
  role: Role | null,
  initialPath = '/activities',
  onScheduleAdd = vi.fn(),
  onScheduleUpdate = vi.fn(),
) =>
  renderWithContext([{ path: 'activities', element: <ActivitiesPage /> }], {
    context: { user: role ? userWithRole(role) : null, activities, onScheduleAdd, onScheduleUpdate },
    initialPath,
  })

describe('ActivitiesPage', () => {
  it("l'admin ouvre la popup « Ajouter un créneau » sans changer de page", () => {
    const { router } = renderActivities('admin')

    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un créneau' }))

    expect(screen.getByRole('dialog', { name: 'Ajouter un créneau' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/activities')
    expect(router.state.location.search).toBe('?creneau=')
  })

  it("le bouton d'une activité ouvre la popup avec cette activité présélectionnée", () => {
    const { router } = renderActivities('admin')

    fireEvent.click(screen.getByRole('button', { name: "Ajouter un créneau d'Aquagym" }))

    expect(router.state.location.search).toBe('?creneau=aquagym')
    expect(screen.getByRole('combobox', { name: 'Activité' }).textContent).toBe('Aquagym')
  })

  it("affiche les créneaux de chaque activité dans un tableau, et le total en chiffre clé", () => {
    renderActivities('admin')

    const table = screen.getByRole('table', { name: 'Créneaux de Aquabike' })
    expect(table.textContent).toContain('Lundi')
    expect(table.textContent).toContain('18:30 – 19:15')
    expect(screen.getByText('Créneaux par semaine').parentElement?.textContent).toContain('1')
  })

  it('affiche une ligne « Pause de N min » entre deux créneaux du même jour qui ne se suivent pas', () => {
    renderWithContext([{ path: 'activities', element: <ActivitiesPage /> }], {
      context: {
        user: userWithRole('admin'),
        activities: [
          {
            activity_id: 'bike',
            activity_name: 'Aquabike',
            schedules: [
              { id: '1', activity_id: 'bike', day_of_week: 1, start_time: '18:30:00', end_time: '19:15:00', active: true },
              { id: '2', activity_id: 'bike', day_of_week: 1, start_time: '19:30:00', end_time: '20:15:00', active: true },
              { id: '3', activity_id: 'bike', day_of_week: 1, start_time: '20:15:00', end_time: '21:00:00', active: true },
            ],
          },
        ],
      },
      initialPath: '/activities',
    })

    expect(screen.getAllByText(/Pause de/).map((el) => el.textContent)).toEqual(['Pause de 15 min'])
    // le jour n'est écrit qu'une fois
    expect(screen.getAllByText('Lundi')).toHaveLength(1)
  })

  it('« Supprimer » demande une confirmation avant de supprimer', async () => {
    const onScheduleDelete = vi.fn().mockResolvedValue(undefined)
    renderWithContext([{ path: 'activities', element: <ActivitiesPage /> }], {
      context: { user: userWithRole('admin'), activities, onScheduleDelete },
      initialPath: '/activities',
    })

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer le créneau du lundi 18:30' }))
    expect(onScheduleDelete).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer' }))

    await waitFor(() =>
      expect(onScheduleDelete).toHaveBeenCalledWith({
        id_activity: 'aquabike',
        day_of_week: 1,
        start_time: '18:30:00',
        end_time: '19:15:00',
      }),
    )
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
    expect(screen.queryByRole('button', { name: 'Ajouter un créneau' })).toBeNull()
  })

  describe('modification d’un créneau', () => {
    it('« Modifier » sur la ligne du créneau ouvre la popup avec ses heures', () => {
      const { router } = renderActivities('admin')

      fireEvent.click(screen.getByRole('link', { name: 'Modifier le créneau du lundi 18:30' }))

      expect(screen.getByRole('dialog', { name: 'Modifier un créneau' }).textContent).toContain('Aquabike - Lundi')
      expect(router.state.location.search).toBe('?modifier=s1')
      expect((screen.getByLabelText('Heure de début') as HTMLInputElement).value).toBe('18:30')
      expect((screen.getByLabelText('Heure de fin') as HTMLInputElement).value).toBe('19:15')
    })

    it('envoie les nouvelles heures en gardant l’activité et le jour', async () => {
      const onScheduleUpdate = vi.fn().mockResolvedValue(undefined)
      renderActivities('admin', '/activities?modifier=s1', vi.fn(), onScheduleUpdate)

      fireEvent.change(screen.getByLabelText('Heure de fin'), { target: { value: '19:30' } })
      fireEvent.click(screen.getByRole('button', { name: 'Modifier' }))

      await waitFor(() =>
        expect(onScheduleUpdate).toHaveBeenCalledWith({
          id: 's1',
          id_activity: 'aquabike',
          day_of_week: 1,
          start_time: '18:30',
          end_time: '19:30',
        }),
      )
    })

    it("refuse une heure de fin avant l'heure de début", () => {
      const onScheduleUpdate = vi.fn()
      renderActivities('admin', '/activities?modifier=s1', vi.fn(), onScheduleUpdate)

      fireEvent.change(screen.getByLabelText('Heure de fin'), { target: { value: '18:00' } })
      fireEvent.click(screen.getByRole('button', { name: 'Modifier' }))

      expect(screen.getByText("L'heure de fin doit être après l'heure de début.")).toBeTruthy()
      expect(onScheduleUpdate).not.toHaveBeenCalled()
    })

    it("n'ouvre rien pour un créneau inconnu", () => {
      renderActivities('admin', '/activities?modifier=inconnu')
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it.each(['client', 'student'] as const)('ne montre pas la popup à un %s', (role) => {
      renderActivities(role, '/activities?modifier=s1')
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })
})
