import { useEffect, useState } from 'react'

import { Button, SelectField, Table, type TableColumn } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import {
  getSubscriptionDeferralFile,
  getSubscriptionDeferrals,
  reviewSubscriptionDeferral,
} from '../services/subscriptionDeferrals'
import type {
  DeferralDecision,
  DeferralRequestStatus,
  SubscriptionDeferral,
} from '../types/subscriptionDeferral'
import {
  DEFERRAL_STATUS_META,
  formatDeferralPeriod,
  formatDeferralSentAt,
} from '../utils/deferralDisplay'
import { openBlobInNewTab } from '../utils/openBlob'
import { formatDate } from '../utils/subscriptionDisplay'

const ALL = 'ALL'
type Filter = DeferralRequestStatus | typeof ALL

const FILTER_OPTIONS: { value: Filter; label: string }[] = [
  { value: 'PENDING', label: 'À vérifier' },
  { value: 'APPROVED', label: 'Approuvées' },
  { value: 'REJECTED', label: 'Refusées' },
  { value: ALL, label: 'Toutes' },
]

const fullName = (d: SubscriptionDeferral) => `${d.first_name} ${d.last_name}`

function reviewErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 400 || error.status === 409) return `${error.message}.`
    if (error.status === 404) return "Cette demande de report n'existe plus."
  }
  return 'Action impossible pour le moment, réessayez plus tard.'
}

// Reports d'abonnements (/admin/reports) : l'admin vérifie les demandes et prolonge l'abonnement actif.
const AdminDeferralsPage = () => {
  const [filter, setFilter] = useState<Filter>('PENDING')
  const [deferrals, setDeferrals] = useState<SubscriptionDeferral[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmRejectId, setConfirmRejectId] = useState<string | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    let ignore = false
    getSubscriptionDeferrals(filter === ALL ? undefined : filter)
      .then((data) => {
        if (!ignore) setDeferrals(data)
      })
      .catch(() => {
        if (!ignore) setError('Impossible de charger les demandes de report pour le moment, réessayez plus tard.')
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [filter])

  const changeFilter = (value: string) => {
    setLoading(true)
    setError('')
    setStatus('')
    setActionError('')
    setFilter(value as Filter)
  }

  const openFile = async (deferral: SubscriptionDeferral) => {
    setActionError('')
    try {
      await openBlobInNewTab(() => getSubscriptionDeferralFile(deferral.id), deferral.file_name)
    } catch {
      setActionError(`Impossible d'ouvrir le certificat de ${fullName(deferral)}.`)
    }
  }

  const review = async (deferral: SubscriptionDeferral, decision: DeferralDecision) => {
    setActionError('')
    setStatus('')
    setSavingId(deferral.id)
    try {
      const reviewed = await reviewSubscriptionDeferral(deferral.id, decision)
      setDeferrals((list) => list.map((item) => (item.id === reviewed.id ? reviewed : item)))
      if (decision === 'APPROVED') {
        const until = reviewed.subscription_end_date
          ? ` (jusqu’au ${formatDate(reviewed.subscription_end_date)})`
          : ''
        setStatus(
          `Demande de ${fullName(reviewed)} approuvée : abonnement ${reviewed.activity_name} prolongé de ${reviewed.incapacity_days} jour${reviewed.incapacity_days > 1 ? 's' : ''}${until}.`,
        )
      } else {
        setStatus(
          `Demande de ${fullName(reviewed)} refusée : l’abonnement ${reviewed.activity_name} reste inchangé.`,
        )
      }
    } catch (err) {
      setActionError(reviewErrorMessage(err))
    } finally {
      setSavingId(null)
      setConfirmRejectId(null)
    }
  }

  const columns: TableColumn<SubscriptionDeferral>[] = [
    {
      key: 'client',
      header: 'Client',
      render: (d) => (
        <div className="flex flex-col">
          <span className="font-semibold">{fullName(d)}</span>
          <span className="text-sm">{d.email}</span>
        </div>
      ),
    },
    {
      key: 'subscription',
      header: 'Abonnement',
      render: (d) => (
        <div className="flex flex-col">
          <span className="font-semibold">{d.activity_name}</span>
          <span className="text-sm">{d.formula_description}</span>
          {d.subscription_end_date && (
            <span className="text-xs text-kl-grey-500">Fin : {formatDate(d.subscription_end_date)}</span>
          )}
        </div>
      ),
    },
    {
      key: 'incapacity',
      header: 'Incapacité',
      render: (d) => (
        <div className="flex flex-col gap-0.5">
          <span>{formatDeferralPeriod(d.incapacity_start_date, d.incapacity_end_date, d.incapacity_days)}</span>
          {d.comment && <span className="text-sm text-kl-grey-500">« {d.comment} »</span>}
        </div>
      ),
    },
    {
      key: 'sent',
      header: 'Envoyée le',
      secondary: true,
      render: (d) => formatDeferralSentAt(d.created_at),
    },
    {
      key: 'file',
      header: 'Fichier',
      className: 'w-28',
      render: (d) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => openFile(d)}
          aria-label={`Voir le certificat de ${fullName(d)}`}
        >
          Voir
        </Button>
      ),
    },
    {
      key: 'decision',
      header: 'Décision',
      className: 'w-44 sm:w-64',
      render: (d) => {
        if (d.status !== 'PENDING') {
          return <span className={DEFERRAL_STATUS_META[d.status].className}>{DEFERRAL_STATUS_META[d.status].label}</span>
        }
        const saving = savingId === d.id
        if (confirmRejectId === d.id) {
          return (
            <div className="flex flex-col gap-2">
              <span className="text-sm">L’abonnement ne sera pas prolongé et le client sera notifié.</span>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => review(d, 'REJECTED')} disabled={saving}>
                  {saving ? 'Envoi…' : 'Confirmer le refus'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setConfirmRejectId(null)} disabled={saving}>
                  Retour
                </Button>
              </div>
            </div>
          )
        }
        return (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => review(d, 'APPROVED')}
              disabled={saving}
              aria-label={`Approuver la demande de ${fullName(d)}`}
            >
              {saving ? 'Envoi…' : 'Approuver'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setConfirmRejectId(d.id)}
              disabled={saving}
              aria-label={`Refuser la demande de ${fullName(d)}`}
            >
              Refuser
            </Button>
          </div>
        )
      },
    },
  ]

  return (
    <main className="flex flex-col gap-10 px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">Administration</span>
          <h1 className="m-0 text-4xl">Reports d’abonnements</h1>
        </div>
        <SelectField label="Afficher" options={FILTER_OPTIONS} value={filter} onChange={changeFilter} className="w-56" />
      </div>

      <p className="m-0 max-w-3xl">
        Approuver une demande prolonge automatiquement la date de fin de l’abonnement actif du nombre de jours
        d’incapacité et avertit le client par notification et e-mail.
      </p>

      {loading && <p className="m-0">Chargement des demandes de report…</p>}
      {error && (
        <p role="alert" className="m-0 font-medium text-red-700">
          {error}
        </p>
      )}

      {!loading && !error && (
        <>
          {actionError && (
            <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
              {actionError}
            </p>
          )}
          <p role="status" className="m-0 font-medium text-kl-teal empty:hidden">
            {status}
          </p>
          <Table
            columns={columns}
            rows={deferrals}
            rowKey={(d) => d.id}
            caption="Demandes de report d’abonnement"
            emptyMessage={filter === 'PENDING' ? 'Aucune demande de report à vérifier.' : 'Aucune demande de report.'}
          />
        </>
      )}
    </main>
  )
}

export default AdminDeferralsPage
