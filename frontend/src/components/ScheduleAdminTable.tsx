import { useState } from 'react'

import { Button, Table, type TableColumn } from './kineline'
import type { Schedule, SchedulRequest } from '../types/scheduleType'
import { toMinutes } from '../utils/scheduleTime'

interface Props {
  /** Le nom de l'activité, pour les libellés des boutons et du tableau */
  activityName: string
  schedules: readonly Schedule[]
  /** Lien vers la popup de modification d'un créneau */
  editLink: (schedule: Schedule) => string
  onScheduleDelete: (schedule: SchedulRequest) => Promise<void>
}

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']

interface Row {
  schedule: Schedule
  /** Premier créneau de son jour : le nom du jour n'est affiché que sur celui-là */
  firstOfDay: boolean
  /** Minutes de pause depuis le créneau précédent du même jour (0 : ils s'enchaînent, ou premier du jour) */
  pause: number
}

/** Les créneaux actifs triés par jour puis par heure, avec la pause depuis le créneau précédent du même jour. */
function toRows(schedules: readonly Schedule[]): Row[] {
  const sorted = schedules
    .filter((s) => s.active)
    .sort((a, b) => a.day_of_week - b.day_of_week || toMinutes(a.start_time) - toMinutes(b.start_time))
  return sorted.map((schedule, index) => {
    const previous = sorted[index - 1]
    const sameDay = previous && previous.day_of_week === schedule.day_of_week
    return {
      schedule,
      firstOfDay: !sameDay,
      pause: sameDay ? toMinutes(schedule.start_time) - toMinutes(previous.end_time) : 0,
    }
  })
}

/**
 * Les créneaux d'une activité côté admin : un tableau Kineline (jour, horaire), une ligne
 * « Pause de N min » entre deux créneaux du même jour qui ne s'enchaînent pas, et
 * « Modifier » (popup) et « Supprimer » (confirmation en deux clics) sur chaque ligne.
 */
const ScheduleAdminTable = ({ activityName, schedules, editLink, onScheduleDelete }: Props) => {
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const remove = async (schedule: Schedule) => {
    setError('')
    setDeletingId(schedule.id)
    try {
      await onScheduleDelete({
        id_activity: schedule.activity_id,
        day_of_week: schedule.day_of_week,
        start_time: schedule.start_time,
        end_time: schedule.end_time,
      })
      setConfirmId(null)
    } catch (error) {
      setError(error instanceof Error && error.message ? error.message : 'Suppression impossible pour le moment, réessayez plus tard.')
    } finally {
      setDeletingId(null)
    }
  }

  const label = (s: Schedule) => `${DAYS[s.day_of_week - 1].toLowerCase()} ${s.start_time.slice(0, 5)}`

  const columns: TableColumn<Row>[] = [
    {
      key: 'day',
      header: 'Jour',
      className: 'w-32',
      // le jour n'est écrit qu'une fois, sur son premier créneau : les suivants se lisent comme un bloc
      render: ({ schedule, firstOfDay }) => (firstOfDay ? DAYS[schedule.day_of_week - 1] : ''),
    },
    {
      key: 'time',
      header: 'Horaire',
      render: ({ schedule }) => `${schedule.start_time.slice(0, 5)} – ${schedule.end_time.slice(0, 5)}`,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'w-44 sm:w-72',
      render: ({ schedule }) => {
        const deleting = deletingId === schedule.id
        if (confirmId === schedule.id) {
          return (
            <div className="flex flex-col gap-2">
              <span className="text-sm">Supprimer le créneau du {label(schedule)} ?</span>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => remove(schedule)} disabled={deleting}>
                  {deleting ? 'Suppression…' : 'Confirmer'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setConfirmId(null)} disabled={deleting}>
                  Retour
                </Button>
              </div>
            </div>
          )
        }
        return (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" to={editLink(schedule)} aria-label={`Modifier le créneau du ${label(schedule)}`}>
              Modifier
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setConfirmId(schedule.id)}
              aria-label={`Supprimer le créneau du ${label(schedule)}`}
            >
              Supprimer
            </Button>
          </div>
        )
      },
    },
  ]

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
          {error}
        </p>
      )}
      <Table
        columns={columns}
        rows={toRows(schedules)}
        rowKey={({ schedule }) => schedule.id}
        rowSeparator={({ pause }) =>
          pause > 0 && (
            <span className="inline-block bg-kl-lime px-2 py-0.5 text-xs font-bold text-kl-teal">Pause de {pause} min</span>
          )
        }
        caption={`Créneaux de ${activityName}`}
        emptyMessage="Aucun créneau pour cette activité."
      />
    </div>
  )
}

export default ScheduleAdminTable
