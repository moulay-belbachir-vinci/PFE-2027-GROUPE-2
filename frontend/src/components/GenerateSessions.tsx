import { useState, type SyntheticEvent } from 'react'

import { Button, MultiSelectField, TextField } from './kineline'
import { ApiError } from '../services/apiClient'
import { generateSessions } from '../services/sessions'
import type { ActivitySchedule } from '../types/scheduleType'
import type { SessionPlanning } from '../types/sessionType'
import { MAX_GENERATION_DAYS, addDays, daysBetween, previewGeneration, toIsoDate } from '../utils/planning'

/** Capacité proposée par défaut (celle des séances déjà générées). */
const DEFAULT_CAPACITY = 16
/** Période proposée par défaut : 4 semaines à partir d'aujourd'hui. */
const DEFAULT_DAYS = 28

interface Props {
  /** Les activités et leurs créneaux (contexte de l'App) */
  activities: readonly ActivitySchedule[]
  /** Le planning actuel : sert à annoncer les séances qui existent déjà */
  sessions: readonly SessionPlanning[]
  /** Appelé après une génération réussie (ex. recharger le planning, fermer une popup) */
  onGenerated?: () => Promise<void> | void
  /** Affiche un bouton « Annuler » (ex. dans une popup) */
  onCancel?: () => void
}

interface FieldErrors {
  activities?: string
  start?: string
  end?: string
  capacity?: string
}

/** "2026-12-09" -> "09/12/2026" */
const formatDate = (isoDate: string) => isoDate.split('-').reverse().join('/')

/** plural(2, 'nouvelle séance') -> "2 nouvelles séances" : chaque mot prend un « s ». */
const plural = (count: number, words: string) =>
  `${count} ${count > 1 ? words.split(' ').map((word) => `${word}s`).join(' ') : words}`

function generationErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) return "Seul un admin peut générer le planning."
  if (error instanceof ApiError && error.status === 422) return 'Les informations envoyées sont invalides.'
  return 'Génération impossible pour le moment, réessayez plus tard.'
}

/**
 * Formulaire de génération du planning (UC admin) : activités, période et capacité.
 * Le backend ne génère qu'une activité par requête : on envoie une requête par activité choisie.
 *
 * Indépendant de la page : il peut être posé tel quel dans une popup (`onCancel` + `onGenerated`).
 */
const GenerateSessions = ({ activities, sessions, onGenerated, onCancel }: Props) => {
  const [today] = useState(() => toIsoDate(new Date()))
  const [activityIds, setActivityIds] = useState<string[]>([])
  const [start, setStart] = useState(today)
  const [end, setEnd] = useState(() => addDays(today, DEFAULT_DAYS - 1))
  const [capacity, setCapacity] = useState(String(DEFAULT_CAPACITY))
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  // les activités arrivent après le premier rendu (chargées par l'App) : tant que l'admin n'a rien
  // touché, la sélection suit « toutes les activités »
  const [touched, setTouched] = useState(false)
  const selectedIds = touched ? activityIds : activities.map((a) => a.activity_id)

  const options = activities.map((activity) => ({ value: activity.activity_id, label: activity.activity_name }))

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {}
    if (selectedIds.length === 0) errors.activities = 'Choisissez au moins une activité.'
    if (!start) errors.start = 'Choisissez une date de début.'
    if (!end) errors.end = 'Choisissez une date de fin.'
    else if (start && end < start) errors.end = 'La date de fin doit être après la date de début.'
    else if (start && daysBetween(start, end) > MAX_GENERATION_DAYS) errors.end = 'La période ne peut pas dépasser un an.'
    const value = Number(capacity)
    if (!Number.isInteger(value) || value < 1) errors.capacity = 'Entrez un nombre entier supérieur à 0.'
    return errors
  }

  const validPeriod = start && end && end >= start && daysBetween(start, end) <= MAX_GENERATION_DAYS
  const preview = validPeriod ? previewGeneration(activities, sessions, selectedIds, start, end) : null
  const toCreate = preview ? preview.total - preview.existing : 0

  const handleSubmit = async (event: SyntheticEvent) => {
    event.preventDefault()
    setError('')
    setStatus('')
    const fieldErrors = validate()
    setErrors(fieldErrors)
    if (Object.keys(fieldErrors).length > 0) return

    setSubmitting(true)
    const done: string[] = []
    try {
      // une requête par activité, l'une après l'autre : en cas d'échec on sait lesquelles sont passées
      for (const id of selectedIds) {
        await generateSessions({ activity_id: id, start_date: start, end_date: end, capacity: Number(capacity) })
        done.push(id)
      }
      await onGenerated?.()
      setStatus(
        toCreate > 0
          ? `Planning généré du ${formatDate(start)} au ${formatDate(end)} : ${plural(toCreate, 'séance')} ajoutée${toCreate > 1 ? 's' : ''} (hors jours de fermeture).`
          : `Aucune nouvelle séance : le planning du ${formatDate(start)} au ${formatDate(end)} était déjà complet.`,
      )
    } catch (error) {
      const names = done.map((id) => options.find((o) => o.value === id)?.label).filter(Boolean)
      setError(
        generationErrorMessage(error) +
          (names.length > 0 ? ` Les séances de ${names.join(', ')} ont quand même été générées.` : ''),
      )
      if (done.length > 0) await onGenerated?.()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
      {error && (
        <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
          {error}
        </p>
      )}

      <MultiSelectField
        label="Activités"
        options={options}
        value={selectedIds}
        onChange={(ids) => {
          setTouched(true)
          setActivityIds(ids)
        }}
        allLabel="Toutes les activités"
        placeholder="Aucune activité"
        error={errors.activities}
        disabled={submitting}
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <TextField
          label="Du"
          type="date"
          value={start}
          onChange={(event) => setStart(event.target.value)}
          error={errors.start}
          disabled={submitting}
          required
        />
        <TextField
          label="Au"
          type="date"
          value={end}
          min={start || undefined}
          onChange={(event) => setEnd(event.target.value)}
          error={errors.end}
          disabled={submitting}
          required
        />
      </div>

      <TextField
        label="Places par séance"
        type="number"
        inputMode="numeric"
        min={1}
        step={1}
        value={capacity}
        onChange={(event) => setCapacity(event.target.value)}
        error={errors.capacity}
        disabled={submitting}
        className="sm:max-w-56"
        required
      />

      {/* aperçu : ce que le backend va créer, recalculé à chaque changement */}
      {preview && selectedIds.length > 0 && (
        <p className="m-0 border-l-6 border-kl-teal bg-kl-grey-100 px-4 py-3" aria-live="polite">
          {toCreate > 0 ? (
            <>
              <strong className="text-kl-grey-900">{plural(toCreate, 'nouvelle séance')}</strong> sur{' '}
              {plural(daysBetween(start, end), 'jour')}
            </>
          ) : (
            <strong className="text-kl-grey-900">Aucune nouvelle séance sur cette période</strong>
          )}
          {preview.existing > 0 && ` (${plural(preview.existing, 'séance')} déjà au planning, ignorée${preview.existing > 1 ? 's' : ''})`}.
          <span className="block text-sm">Les jours de fermeture du centre seront retirés automatiquement.</span>
        </p>
      )}

      {/* role="status" : la confirmation est annoncée par les lecteurs d'écran */}
      <p role="status" className="m-0 font-medium text-kl-teal empty:hidden">
        {status}
      </p>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Génération…' : 'Générer les séances'}
        </Button>
        {onCancel && (
          <Button variant="outline" onClick={onCancel} disabled={submitting}>
            Annuler
          </Button>
        )}
      </div>
    </form>
  )
}

export default GenerateSessions
