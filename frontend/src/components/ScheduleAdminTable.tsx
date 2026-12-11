import { Fragment, useState } from 'react'

import { ActionMenu, Button, Modal, Table, type TableColumn } from './kineline'
import type { Schedule, SchedulRequest } from '../types/scheduleType'
import { toMinutes } from '../utils/scheduleTime'

interface Props {
  /** Le nom de l'activité, pour les libellés du tableau et de la confirmation */
  activityName: string
  schedules: readonly Schedule[]
  /** Lien vers la popup de modification d'un créneau */
  editLink: (schedule: Schedule) => string
  onScheduleDelete: (schedule: SchedulRequest) => Promise<void>
}

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']

/** L'écart (en minutes) entre deux créneaux qui est signalé comme une pause */
const PAUSE_MINUTES = 15

/** Une ligne du tableau : un jour et ses créneaux actifs, triés par heure. */
interface DayRow {
  day: number
  slots: Schedule[]
}

function toRows(schedules: readonly Schedule[]): DayRow[] {
  return DAYS.map((_, index) => ({
    day: index + 1,
    slots: schedules
      .filter((s) => s.active && s.day_of_week === index + 1)
      .sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time)),
  })).filter((row) => row.slots.length > 0)
}

const hours = (s: Schedule) => `${s.start_time.slice(0, 5)} – ${s.end_time.slice(0, 5)}`
const slotLabel = (s: Schedule) => `${DAYS[s.day_of_week - 1].toLowerCase()} ${s.start_time.slice(0, 5)}`

/**
 * Les créneaux d'une activité côté admin : un tableau Kineline avec une ligne par jour, les créneaux
 * en pastilles (menu « ⋮ » : Modifier / Supprimer) et « Pause 15 min » entre deux créneaux séparés de 15 minutes.
 */
const ScheduleAdminTable = ({ activityName, schedules, editLink, onScheduleDelete }: Props) => {
  // le créneau dont on demande la suppression (popup de confirmation ouverte)
  const [toDelete, setToDelete] = useState<Schedule | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  const closeConfirm = () => {
    setToDelete(null)
    setError('')
  }

  const remove = async () => {
    if (!toDelete) return
    setError('')
    setDeleting(true)
    try {
      await onScheduleDelete({
        id_activity: toDelete.activity_id,
        day_of_week: toDelete.day_of_week,
        start_time: toDelete.start_time,
        end_time: toDelete.end_time,
      })
      setToDelete(null)
    } catch (error) {
      setError(error instanceof Error && error.message ? error.message : 'Suppression impossible pour le moment, réessayez plus tard.')
    } finally {
      setDeleting(false)
    }
  }

  const columns: TableColumn<DayRow>[] = [
    { key: 'day', header: 'Jour', className: 'w-32 align-top', render: ({ day }) => DAYS[day - 1] },
    {
      key: 'slots',
      header: 'Horaires',
      render: ({ slots }) => (
        <div className="flex flex-wrap items-center gap-2">
          {slots.map((slot, index) => {
            const previous = slots[index - 1]
            const pause = previous ? toMinutes(slot.start_time) - toMinutes(previous.end_time) : 0
            return (
              <Fragment key={slot.id}>
                {/* self-stretch : même hauteur que les pastilles des créneaux */}
                {pause === PAUSE_MINUTES && (
                  <span className="flex items-center self-stretch border border-kl-lime bg-kl-lime px-3 text-sm font-bold whitespace-nowrap text-kl-teal">
                    Pause {pause} min
                  </span>
                )}
                <span className="flex items-center gap-1 border border-kl-teal/10 bg-kl-sand py-1 pr-1 pl-3">
                  <span className="text-sm font-semibold whitespace-nowrap text-kl-teal">{hours(slot)}</span>
                  <ActionMenu
                    label={`Actions du créneau du ${slotLabel(slot)}`}
                    items={[
                      { label: 'Modifier', to: editLink(slot) },
                      { label: 'Supprimer', danger: true, onSelect: () => setToDelete(slot) },
                    ]}
                  />
                </span>
              </Fragment>
            )
          })}
        </div>
      ),
    },
  ]

  return (
    <>
      <Table
        columns={columns}
        rows={toRows(schedules)}
        rowKey={({ day }) => String(day)}
        caption={`Créneaux de ${activityName}`}
        emptyMessage="Aucun créneau pour cette activité."
      />

      <Modal
        open={toDelete !== null}
        onClose={closeConfirm}
        title="Supprimer le créneau"
        description={toDelete && `${activityName} - ${DAYS[toDelete.day_of_week - 1]} ${hours(toDelete)}`}
      >
        <div className="flex flex-col gap-6">
          {error && (
            <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
              {error}
            </p>
          )}
          <p className="m-0">Le créneau ne sera plus utilisé pour générer le planning.</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={remove} disabled={deleting}>
              {deleting ? 'Suppression…' : 'Supprimer le créneau'}
            </Button>
            <Button variant="outline" onClick={closeConfirm} disabled={deleting}>
              Annuler
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}

export default ScheduleAdminTable
