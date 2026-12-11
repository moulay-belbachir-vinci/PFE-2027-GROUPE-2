import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'

import { Button, SelectField, Table, TextField, type SelectOption, type TableColumn } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import {
  computeIncapacityDays,
  DEFERRAL_CERTIFICATE_EXTENSIONS,
  DEFERRAL_CERTIFICATE_TYPES,
  formatFileSize,
  getMySubscriptionDeferrals,
  requestSubscriptionDeferral,
  updateSubscriptionDeferral,
  validateDeferralCertificate,
} from '../services/subscriptionDeferrals'
import { getMySubscriptions } from '../services/subscriptions'
import type { Context } from '../types/context'
import type { Subscription } from '../types/subscription'
import type { SubscriptionDeferral, SubscriptionDeferralResponse } from '../types/subscriptionDeferral'
import { DEFERRAL_STATUS_META, formatDeferralPeriod, formatDeferralSentAt } from '../utils/deferralDisplay'
import { formatDate } from '../utils/subscriptionDisplay'

const ACCEPT_ATTR = [...DEFERRAL_CERTIFICATE_TYPES, ...DEFERRAL_CERTIFICATE_EXTENSIONS].join(',')

function formatSubscriptionLabel(subscription: Subscription, activityName: string): string {
  const credits =
    subscription.remaining_sessions === null
      ? 'Illimité'
      : `${subscription.remaining_sessions} séance${subscription.remaining_sessions > 1 ? 's' : ''}`

  if (subscription.start_date && subscription.end_date) {
    return `${activityName} — ${credits} (du ${formatDate(subscription.start_date)} au ${formatDate(subscription.end_date)})`
  }
  return `${activityName} — ${credits} (en attente d’activation)`
}

function submitErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 404) {
      return err.message && err.message !== 'Route introuvable'
        ? err.message
        : "Le service d'envoi des demandes de report n'est pas disponible côté serveur."
    }
    if ([400, 409, 422].includes(err.status)) {
      return err.message
    }
    if (err.status === 403) {
      return 'Cet abonnement ne vous appartient pas.'
    }
  }
  return "Impossible d'envoyer votre demande pour le moment, réessayez plus tard."
}

interface SubmittedSummary {
  subscriptionLabel: string
  startDate: string
  endDate: string
  days: number
  fileName: string
  isUpdate?: boolean
  response: SubscriptionDeferralResponse
}

const SubscriptionDeferralPage = () => {
  const { activities } = useOutletContext<Context>()
  const fileInputId = useId()
  const fileErrorId = `${fileInputId}-error`
  const commentId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [subscriptions, setSubscriptions] = useState<Subscription[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [history, setHistory] = useState<SubscriptionDeferral[] | null>(null)

  const [subscriptionId, setSubscriptionId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [comment, setComment] = useState('')

  const [subscriptionError, setSubscriptionError] = useState('')
  const [startDateError, setStartDateError] = useState('')
  const [endDateError, setEndDateError] = useState('')
  const [fileError, setFileError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState<SubmittedSummary | null>(null)
  const [editingDeferral, setEditingDeferral] = useState<SubscriptionDeferral | null>(null)

  useEffect(() => {
    let ignore = false
    getMySubscriptions()
      .then((data) => {
        if (ignore) return
        setSubscriptions(data)
        const eligible = data.filter((s) => s.status === 'active')
        if (eligible.length > 0) {
          setSubscriptionId((prev) => prev || eligible[0].id)
        }
      })
      .catch(() => {
        if (!ignore) setLoadError(true)
      })
    getMySubscriptionDeferrals()
      .then((list) => {
        if (!ignore && Array.isArray(list)) {
          setHistory(
            list.filter(
              (d) =>
                d &&
                typeof d.incapacity_start_date === 'string' &&
                typeof d.incapacity_end_date === 'string' &&
                d.status in DEFERRAL_STATUS_META,
            ),
          )
        }
      })
      .catch(() => {})
    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const activityNameOf = (sub: Subscription) =>
    sub.activity_name ||
    activities.find((a) => a.activity_id === sub.activity_id)?.activity_name ||
    'Abonnement'

  const eligibleSubscriptions = (subscriptions ?? []).filter((s) => s.status === 'active')
  const subscriptionOptions: SelectOption[] = eligibleSubscriptions.map((sub) => ({
    value: sub.id,
    label: formatSubscriptionLabel(sub, activityNameOf(sub)),
  }))

  const incapacityDays = computeIncapacityDays(startDate, endDate)

  const updateSelectedFile = (selected: File | null) => {
    setFile(selected)
    setPreviewUrl(
      selected && selected.type.startsWith('image/') && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(selected)
        : null,
    )
  }

  const clearFile = () => {
    updateSelectedFile(null)
    setFileError('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const clearValidationErrors = () => {
    setSubmitError('')
    setSubscriptionError('')
    setStartDateError('')
    setEndDateError('')
  }

  const resetForNewRequest = () => {
    setEditingDeferral(null)
    setSubmitted(null)
    setStartDate('')
    setEndDate('')
    setComment('')
    clearFile()
    clearValidationErrors()
  }

  const startEditing = (deferral: SubscriptionDeferral) => {
    setSubmitted(null)
    setEditingDeferral(deferral)
    setSubscriptionId(deferral.subscription_id)
    setStartDate(deferral.incapacity_start_date)
    setEndDate(deferral.incapacity_end_date)
    setComment(deferral.comment ?? '')
    clearFile()
    clearValidationErrors()
  }

  const cancelEditing = () => {
    resetForNewRequest()
    if (eligibleSubscriptions.length > 0) {
      setSubscriptionId(eligibleSubscriptions[0].id)
    }
  }

  const pendingForSelected =
    history?.find((d) => d.subscription_id === subscriptionId && d.status === 'PENDING') ?? null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitError('')

    let valid = true
    if (!editingDeferral && !subscriptionId) {
      setSubscriptionError('Veuillez sélectionner un abonnement.')
      valid = false
    } else {
      setSubscriptionError('')
    }

    if (!startDate) {
      setStartDateError('La date de début est obligatoire.')
      valid = false
    } else {
      setStartDateError('')
    }

    if (!endDate) {
      setEndDateError('La date de fin est obligatoire.')
      valid = false
    } else if (startDate && computeIncapacityDays(startDate, endDate) === null) {
      setEndDateError('La date de fin doit être postérieure ou égale à la date de début.')
      valid = false
    } else {
      setEndDateError('')
    }

    const fileProblem = editingDeferral && !file ? '' : validateDeferralCertificate(file)
    setFileError(fileProblem)
    if (fileProblem) valid = false

    const days = computeIncapacityDays(startDate, endDate)
    if (!valid || days === null || (!editingDeferral && !file)) return

    setSubmitting(true)
    try {
      if (editingDeferral) {
        const updated = await updateSubscriptionDeferral({
          id: editingDeferral.id,
          incapacityStartDate: startDate,
          incapacityEndDate: endDate,
          certificate: file,
          comment,
        })
        const selectedLabel =
          subscriptionOptions.find((opt) => opt.value === updated.subscription_id)?.label ??
          `${updated.activity_name} — ${updated.formula_description}`

        setHistory((prev) =>
          prev ? prev.map((item) => (item.id === updated.id ? updated : item)) : [updated],
        )
        setEditingDeferral(null)
        setSubmitted({
          subscriptionLabel: selectedLabel,
          startDate,
          endDate,
          days,
          fileName: updated.file_name,
          isUpdate: true,
          response: updated,
        })
      } else {
        const response = await requestSubscriptionDeferral({
          subscriptionId,
          incapacityStartDate: startDate,
          incapacityEndDate: endDate,
          certificate: file!,
          comment,
        })

        const selectedLabel =
          subscriptionOptions.find((opt) => opt.value === subscriptionId)?.label ?? 'Abonnement'

        setSubmitted({
          subscriptionLabel: selectedLabel,
          startDate,
          endDate,
          days,
          fileName: file!.name,
          response,
        })
      }
      getMySubscriptionDeferrals()
        .then((list) => {
          if (Array.isArray(list)) setHistory(list)
        })
        .catch(() => {})
    } catch (err) {
      setSubmitError(submitErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="mx-auto flex max-w-(--container-kl) flex-col gap-10 px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">
            Mon espace · Abonnements
          </span>
          <h1 className="m-0 text-4xl">Demander un report d’abonnement</h1>
          <p className="m-0 max-w-2xl text-kl-grey-500">
            En cas d’incapacité temporaire de pratique sportive, transmettez votre certificat médical et
            indiquez manuellement les dates de votre arrêt pour demander la prolongation de votre abonnement.
          </p>
        </div>
        <Button size="sm" variant="outline" to="/espace">
          Retour à mon espace
        </Button>
      </div>

      {loadError ? (
        <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-5 py-4 font-medium text-red-700">
          Impossible de charger vos abonnements pour le moment, réessayez plus tard.
        </p>
      ) : subscriptions === null ? (
        <p className="m-0">Chargement de vos abonnements…</p>
      ) : eligibleSubscriptions.length === 0 && !editingDeferral ? (
        <section className="max-w-2xl border-l-6 border-kl-teal bg-kl-grey-100 p-6">
          <h2 className="mt-0 mb-2 text-2xl">Aucun abonnement éligible</h2>
          <p className="mt-0 mb-5 text-kl-grey-500">
            Vous n’avez actuellement aucun abonnement actif pouvant faire l’objet d’un report.
          </p>
          <Button size="sm" to="/activities">
            Découvrir les formules
          </Button>
        </section>
      ) : submitted ? (
        <section
          aria-live="polite"
          className="flex max-w-2xl flex-col gap-5 border-l-6 border-kl-lime bg-kl-sand p-6"
        >
          <h2 className="m-0 text-2xl">
            {submitted.isUpdate ? 'Demande de report mise à jour' : 'Demande de report enregistrée'}
          </h2>
          <p className="m-0 text-kl-grey-900">
            Votre justificatif a bien été transmis et sera vérifié par l’équipe KineLine.
          </p>
          <dl className="m-0 grid grid-cols-1 gap-3 bg-white p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-bold text-kl-teal uppercase">Abonnement</dt>
              <dd className="m-0 mt-1 text-kl-grey-900">{submitted.subscriptionLabel}</dd>
            </div>
            <div>
              <dt className="font-bold text-kl-teal uppercase">Période d’incapacité</dt>
              <dd className="m-0 mt-1 text-kl-grey-900">
                Du {formatDate(submitted.startDate)} au {formatDate(submitted.endDate)} ({submitted.days}{' '}
                jour{submitted.days > 1 ? 's' : ''})
              </dd>
            </div>
            <div>
              <dt className="font-bold text-kl-teal uppercase">Certificat joint</dt>
              <dd className="m-0 mt-1 text-kl-grey-900">{submitted.fileName}</dd>
            </div>
            <div>
              <dt className="font-bold text-kl-teal uppercase">Statut</dt>
              <dd className="m-0 mt-1 font-semibold text-kl-teal">En attente de validation</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-3">
            <Button size="sm" to="/espace">
              Retour à mon espace
            </Button>
            <Button size="sm" variant="outline" onClick={resetForNewRequest}>
              Faire une autre demande
            </Button>
          </div>
        </section>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex max-w-2xl flex-col gap-6 border-l-4 border-kl-teal bg-kl-grey-100 p-6 sm:p-8"
        >
          {editingDeferral && (
            <div className="border-l-4 border-kl-teal bg-white px-4 py-3 text-sm">
              <p className="m-0 font-bold text-kl-teal">Modification de la demande en attente</p>
              <p className="m-0 mt-1 text-kl-grey-500">
                Vous pouvez modifier les dates d’incapacité, le commentaire et remplacer ou conserver le certificat
                actuel.
              </p>
            </div>
          )}

          {!editingDeferral && pendingForSelected && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-l-4 border-kl-lime bg-white px-4 py-3 text-sm">
              <p className="m-0 text-kl-grey-900">
                Une demande de report est déjà en attente pour cet abonnement.
              </p>
              <Button size="sm" variant="outline" onClick={() => startEditing(pendingForSelected)}>
                Modifier la demande en cours
              </Button>
            </div>
          )}

          {submitError && (
            <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
              {submitError}
            </p>
          )}

          <SelectField
            label="Abonnement à reporter"
            options={subscriptionOptions}
            value={subscriptionId}
            onChange={(val) => {
              setSubscriptionId(val)
              setSubscriptionError('')
            }}
            error={subscriptionError}
            disabled={submitting || editingDeferral !== null}
          />

          <fieldset className="m-0 flex flex-col gap-4 border-0 p-0">
            <legend className="mb-1 text-sm font-extrabold tracking-wide text-kl-teal uppercase">
              Dates d’incapacité de pratique sportive
            </legend>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label="Date de début d’incapacité"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value)
                  setStartDateError('')
                  setEndDateError('')
                }}
                error={startDateError}
                required
                disabled={submitting}
              />

              <TextField
                label="Date de fin d’incapacité"
                type="date"
                min={startDate || undefined}
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value)
                  setEndDateError('')
                }}
                error={endDateError}
                required
                disabled={submitting}
              />
            </div>

            {incapacityDays !== null && (
              <p
                data-testid="incapacity-duration"
                className="m-0 border-l-4 border-kl-lime bg-white px-4 py-2.5 text-sm font-semibold text-kl-teal"
              >
                Durée d’incapacité calculée : {incapacityDays} jour{incapacityDays > 1 ? 's' : ''}
              </p>
            )}
          </fieldset>

          <div className="flex flex-col gap-2">
            <label
              htmlFor={fileInputId}
              className="text-[13px] font-bold tracking-wide text-kl-teal uppercase"
            >
              Certificat médical (JPG, PNG, WEBP ou PDF — 10 Mo max)
            </label>
            {editingDeferral && (
              <p className="m-0 text-xs text-kl-grey-500">
                Certificat actuel : <strong className="text-kl-teal">{editingDeferral.file_name}</strong> — laissez
                vide pour le conserver, ou sélectionnez un nouveau fichier pour le remplacer.
              </p>
            )}
            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              accept={ACCEPT_ATTR}
              aria-invalid={fileError ? true : undefined}
              aria-describedby={fileError ? fileErrorId : undefined}
              disabled={submitting}
              onChange={(event) => {
                const selected = event.target.files?.[0] ?? null
                updateSelectedFile(selected)
                setFileError(selected ? validateDeferralCertificate(selected) : '')
              }}
              className="border-2 border-kl-teal bg-white text-sm text-kl-grey-900 file:mr-4 file:cursor-pointer file:border-0 file:bg-kl-teal file:px-4 file:py-3 file:font-bold file:text-white file:uppercase hover:file:bg-kl-teal-dark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-kl-lime-strong"
            />
            {fileError && (
              <p id={fileErrorId} role="alert" className="m-0 text-sm font-medium text-red-700">
                {fileError}
              </p>
            )}

            {file && !fileError && (
              <div className="mt-1 flex flex-wrap items-center justify-between gap-4 border border-kl-grey-200 bg-white p-3">
                <div className="flex items-center gap-3">
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt={`Aperçu de ${file.name}`}
                      className="h-14 w-14 border border-kl-grey-200 object-cover"
                    />
                  )}
                  <div className="text-sm">
                    <p className="m-0 font-bold text-kl-teal">{file.name}</p>
                    <p className="m-0 text-xs text-kl-grey-500">{formatFileSize(file.size)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearFile}
                  disabled={submitting}
                  className="cursor-pointer border-0 bg-transparent p-0 text-xs font-bold text-red-700 underline hover:text-red-900"
                >
                  Retirer le fichier
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={commentId} className="text-[13px] font-bold tracking-wide text-kl-teal uppercase">
              Précisions complémentaires (optionnel)
            </label>
            <textarea
              id={commentId}
              rows={3}
              maxLength={500}
              placeholder="Ex. : reprise progressive prévue après accord médical…"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              disabled={submitting}
              className="border-2 border-kl-teal bg-white px-4 py-3 text-base text-kl-grey-900 outline-none placeholder:text-kl-grey-500/70 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-kl-lime-strong disabled:opacity-45"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={submitting}>
              {submitting
                ? 'Enregistrement…'
                : editingDeferral
                  ? 'Enregistrer les modifications'
                  : 'Envoyer ma demande de report'}
            </Button>
            {editingDeferral ? (
              <Button variant="outline" onClick={cancelEditing} disabled={submitting}>
                Annuler la modification
              </Button>
            ) : (
              <Button variant="outline" to="/espace">
                Annuler
              </Button>
            )}
          </div>
        </form>
      )}

      {history !== null && (
        <section className="flex flex-col gap-4">
          <h2 className="m-0 text-2xl">Mes demandes de report</h2>
          <Table
            columns={
              [
                {
                  key: 'subscription',
                  header: 'Abonnement',
                  render: (d) => (
                    <div className="flex flex-col">
                      <span className="font-semibold">{d.activity_name}</span>
                      <span className="text-sm">{d.formula_description}</span>
                    </div>
                  ),
                },
                {
                  key: 'period',
                  header: 'Incapacité',
                  secondary: true,
                  render: (d) => formatDeferralPeriod(d.incapacity_start_date, d.incapacity_end_date, d.incapacity_days),
                },
                {
                  key: 'file',
                  header: 'Certificat',
                  secondary: true,
                  render: (d) => d.file_name,
                },
                {
                  key: 'sent',
                  header: 'Envoyée le',
                  secondary: true,
                  render: (d) => formatDeferralSentAt(d.created_at),
                },
                {
                  key: 'status',
                  header: 'Statut',
                  render: (d) => (
                    <span className={DEFERRAL_STATUS_META[d.status].className}>
                      {DEFERRAL_STATUS_META[d.status].label}
                    </span>
                  ),
                },
                {
                  key: 'action',
                  header: 'Action',
                  className: 'w-32',
                  render: (d) =>
                    d.status === 'PENDING' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => startEditing(d)}
                        aria-label={`Modifier la demande du ${formatDate(d.incapacity_start_date)} au ${formatDate(d.incapacity_end_date)}`}
                      >
                        Modifier
                      </Button>
                    ) : (
                      '—'
                    ),
                },
              ] satisfies TableColumn<SubscriptionDeferral>[]
            }
            rows={history}
            rowKey={(d) => d.id}
            caption="Mes demandes de report"
            emptyMessage="Aucune demande de report envoyée pour le moment."
          />
        </section>
      )}
    </main>
  )
}

export default SubscriptionDeferralPage
