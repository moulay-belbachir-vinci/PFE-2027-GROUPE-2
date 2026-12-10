import { useEffect, useState } from 'react'

import { Button, SelectField, Table, type TableColumn } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import { getCertificateFile, getCertificates, reviewCertificate } from '../services/certificates'
import type { CertificateDecision, CertificateStatus, MedicalCertificate } from '../types/certificate'
import { formatDay, formatTime } from '../utils/reservation'

/** Filtre « Tous » : pas de `?status=` envoyé au backend. */
const ALL = 'ALL'
type Filter = CertificateStatus | typeof ALL

const FILTER_OPTIONS: { value: Filter; label: string }[] = [
  { value: 'PENDING', label: 'À vérifier' },
  { value: 'ACCEPTED', label: 'Acceptés' },
  { value: 'REJECTED', label: 'Refusés' },
  { value: ALL, label: 'Tous' },
]

const STATUS_LABELS: Record<CertificateStatus, string> = {
  PENDING: 'À vérifier',
  ACCEPTED: 'Accepté',
  REJECTED: 'Refusé',
}

const STATUS_CLASSES: Record<CertificateStatus, string> = {
  PENDING: 'text-kl-grey-900',
  ACCEPTED: 'text-kl-teal',
  REJECTED: 'text-red-700',
}

const fullName = (c: MedicalCertificate) => `${c.first_name} ${c.last_name}`

const formatSentAt = (iso: string) =>
  new Date(iso).toLocaleString('fr-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function reviewErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    // 400 (déjà vérifié) / 409 (réservation impossible à rétablir) : la raison vient du backend
    if (error.status === 400 || error.status === 409) return `${error.message}.`
    if (error.status === 404) return "Ce certificat n'existe plus."
  }
  return 'Action impossible pour le moment, réessayez plus tard.'
}

// Certificats médicaux (/admin/certificats) : l'admin vérifie les justificatifs d'absence des clients.
const AdminCertificatesPage = () => {
  const [filter, setFilter] = useState<Filter>('PENDING')
  const [certificates, setCertificates] = useState<MedicalCertificate[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmRejectId, setConfirmRejectId] = useState<string | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const [status, setStatus] = useState('')

  // recharge la liste à chaque changement du filtre (le backend filtre : GET /certificates?status=…)
  useEffect(() => {
    let ignore = false
    getCertificates(filter === ALL ? undefined : filter)
      .then((data) => {
        if (!ignore) setCertificates(data)
      })
      .catch(() => {
        if (!ignore) setError('Impossible de charger les certificats pour le moment, réessayez plus tard.')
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

  // Le fichier exige le token : on le télécharge puis on l'ouvre dans un nouvel onglet.
  const openFile = async (certificate: MedicalCertificate) => {
    setActionError('')
    // l'onglet est ouvert TOUT DE SUITE (pendant le clic), sinon le navigateur bloque la popup
    const tab = window.open('', '_blank')
    try {
      const blob = await getCertificateFile(certificate.id)
      const url = URL.createObjectURL(blob)
      if (tab) {
        tab.location.href = url
      } else {
        // popup bloquée : on télécharge le fichier plutôt que de quitter l'application
        const link = document.createElement('a')
        link.href = url
        link.download = certificate.file_name
        link.click()
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch {
      tab?.close()
      setActionError(`Impossible d'ouvrir le certificat de ${fullName(certificate)}.`)
    }
  }

  const review = async (certificate: MedicalCertificate, decision: CertificateDecision) => {
    setActionError('')
    setStatus('')
    setSavingId(certificate.id)
    try {
      const reviewed = await reviewCertificate(certificate.id, decision)
      setCertificates((list) => list.map((c) => (c.id === reviewed.id ? reviewed : c)))
      const session = `${reviewed.activity_name} du ${formatDay(reviewed.start_datetime)}`
      setStatus(
        decision === 'ACCEPTED'
          ? `Certificat de ${fullName(reviewed)} accepté : la séance ${session} reste annulée.`
          : `Certificat de ${fullName(reviewed)} refusé : la réservation ${session} est rétablie.`,
      )
    } catch (error) {
      setActionError(reviewErrorMessage(error))
    } finally {
      setSavingId(null)
      setConfirmRejectId(null)
    }
  }

  const columns: TableColumn<MedicalCertificate>[] = [
    {
      key: 'client',
      header: 'Client',
      render: (c) => (
        <div className="flex flex-col">
          <span className="font-semibold">{fullName(c)}</span>
          <span className="text-sm">{c.email}</span>
        </div>
      ),
    },
    {
      key: 'session',
      header: 'Séance',
      render: (c) => (
        <div className="flex flex-col">
          <span className="font-semibold">{c.activity_name}</span>
          <span className="text-sm">
            {formatDay(c.start_datetime)}, {formatTime(c.start_datetime)} - {formatTime(c.end_datetime)}
          </span>
        </div>
      ),
    },
    { key: 'sent', header: 'Envoyé le', secondary: true, render: (c) => formatSentAt(c.created_at) },
    {
      key: 'file',
      header: 'Fichier',
      className: 'w-28',
      render: (c) => (
        <Button size="sm" variant="ghost" onClick={() => openFile(c)} aria-label={`Voir le certificat de ${fullName(c)}`}>
          Voir
        </Button>
      ),
    },
    {
      key: 'decision',
      header: 'Décision',
      className: 'w-40 sm:w-64',
      render: (c) => {
        if (c.status !== 'PENDING') {
          return <span className={`font-semibold ${STATUS_CLASSES[c.status]}`}>{STATUS_LABELS[c.status]}</span>
        }
        const saving = savingId === c.id
        if (confirmRejectId === c.id) {
          return (
            <div className="flex flex-col gap-2">
              <span className="text-sm">La réservation sera rétablie et le crédit repris.</span>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => review(c, 'REJECTED')} disabled={saving}>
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
              onClick={() => review(c, 'ACCEPTED')}
              disabled={saving}
              aria-label={`Accepter le certificat de ${fullName(c)}`}
            >
              {saving ? 'Envoi…' : 'Accepter'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setConfirmRejectId(c.id)}
              disabled={saving}
              aria-label={`Refuser le certificat de ${fullName(c)}`}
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
          <h1 className="m-0 text-4xl">Certificats médicaux</h1>
        </div>
        <SelectField label="Afficher" options={FILTER_OPTIONS} value={filter} onChange={changeFilter} className="w-56" />
      </div>

      <p className="m-0 max-w-3xl">
        Quand un client envoie un certificat, sa séance est annulée tout de suite et le crédit rendu. Refuser un
        certificat non valable rétablit la réservation et reprend le crédit.
      </p>

      {loading && <p className="m-0">Chargement des certificats…</p>}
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
            rows={certificates}
            rowKey={(c) => c.id}
            caption="Certificats médicaux"
            emptyMessage={filter === 'PENDING' ? 'Aucun certificat à vérifier.' : 'Aucun certificat.'}
          />
        </>
      )}
    </main>
  )
}

export default AdminCertificatesPage
