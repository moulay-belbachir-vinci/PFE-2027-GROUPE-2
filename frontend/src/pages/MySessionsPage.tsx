import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import CertificateUploadForm from '../components/CertificateUploadForm'
import { Button, Table, type TableColumn } from '../components/kineline'
import { cancelReservation, getMyReservations } from '../services/reservations'
import type { Context } from '../types/context'
import type { Reservation } from '../types/reservation'
import { canCancel, reservationErrorMessage } from '../utils/reservation'

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' })

const formatTime = (iso: string) => new Date(iso).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' })

const COLUMNS: TableColumn<Reservation>[] = [
  { key: 'activity', header: 'Activité', render: (r) => r.activity_name },
  { key: 'date', header: 'Date', render: (r) => formatDate(r.start_datetime) },
  { key: 'time', header: 'Horaire', render: (r) => `${formatTime(r.start_datetime)} - ${formatTime(r.end_datetime)}` },
  {
    key: 'payment',
    header: 'Paiement',
    secondary: true,
    render: (r) => (r.with_subscription ? 'Abonnement' : 'À l’unité'),
  },
  {
    key: 'status',
    header: 'Statut',
    className: 'w-32',
    render: (r) =>
      r.status === 'CANCELED' ? (
        <span className="font-semibold text-red-700">Annulée</span>
      ) : (
        <span className="font-semibold text-kl-teal">Confirmée</span>
      ),
  },
]

// Mes séances (/mes-seances) : les réservations du client connecté, à venir puis l'historique.
const MySessionsPage = () => {
  const { user } = useOutletContext<Context>()
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmId, setConfirmId] = useState<string | null>(null) // réservation dont on demande de confirmer l'annulation
  const [cancelingId, setCancelingId] = useState<string | null>(null) // réservation en cours d'annulation
  const [cancelError, setCancelError] = useState('')
  const [status, setStatus] = useState('') // confirmation de la dernière annulation
  const [certificateFor, setCertificateFor] = useState<Reservation | null>(null) // absence à justifier

  useEffect(() => {
    let ignore = false
    getMyReservations()
      .then((data) => {
        if (!ignore) setReservations(data)
      })
      .catch(() => {
        if (!ignore) setError('Impossible de charger vos séances pour le moment, réessayez plus tard.')
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [])

  // l'heure de référence est fixée à l'ouverture de la page (pas recalculée à chaque rendu)
  const [now] = useState(() => Date.now())
  const byStart = (a: Reservation, b: Reservation) => a.start_datetime.localeCompare(b.start_datetime)
  const upcoming = reservations
    .filter((r) => r.status === 'CONFIRMED' && new Date(r.start_datetime).getTime() >= now)
    .sort(byStart)
  const history = reservations.filter((r) => !upcoming.includes(r)).sort((a, b) => byStart(b, a))

  // UC08 : le client annule sa réservation (le backend vérifie le délai)
  const cancel = async (reservation: Reservation) => {
    setCancelError('')
    setStatus('')
    setCancelingId(reservation.id)
    try {
      // pas de mise à jour « optimiste » : la ligne change seulement quand le backend a accepté
      const canceled = await cancelReservation(reservation.id)
      setReservations((reservations) => reservations.map((r) => (r.id === canceled.id ? canceled : r)))
      setStatus(`Votre séance ${canceled.activity_name} du ${formatDate(canceled.start_datetime)} est annulée.`)
    } catch (error) {
      setCancelError(reservationErrorMessage(error))
    } finally {
      setCancelingId(null)
      setConfirmId(null)
    }
  }

  // Certificat médical accepté par le backend : la réservation est annulée (crédit rendu)
  const onCertificateUploaded = (reservation: Reservation) => {
    setReservations((reservations) =>
      reservations.map((r) => (r.id === reservation.id ? { ...r, status: 'CANCELED' } : r)),
    )
    setCertificateFor(null)
    setStatus(
      `Certificat envoyé : votre séance ${reservation.activity_name} du ${formatDate(reservation.start_datetime)} est annulée` +
        (reservation.with_subscription ? ' et rendue à votre abonnement.' : '.'),
    )
  }

  /** Bouton qui ouvre le formulaire « Justifier mon absence » pour cette réservation. */
  const certificateButton = (r: Reservation) => (
    <Button
      size="sm"
      variant="outline"
      onClick={() => {
        setStatus('')
        setCancelError('')
        setCertificateFor(r)
      }}
      aria-label={`Envoyer un certificat médical pour la séance ${r.activity_name} du ${formatDate(r.start_datetime)}`}
    >
      Certificat
    </Button>
  )

  // Séances à venir : toutes confirmées, donc la colonne « Statut » laisse sa place à l'annulation
  const upcomingColumns: TableColumn<Reservation>[] = [
    ...COLUMNS.filter((column) => column.key !== 'status'),
    {
      key: 'cancel',
      header: 'Annulation',
      className: 'w-40 sm:w-56',
      render: (r) => {
        // matin : jusqu'à la veille 20h ; après-midi et soir : jusqu'à 12h le jour même
        // délai dépassé : seul un certificat médical permet encore d'annuler
        if (!canCancel(r.start_datetime, now)) {
          return (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">Délai dépassé</span>
              {certificateButton(r)}
            </div>
          )
        }
        if (confirmId !== r.id) {
          return (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setConfirmId(r.id)}
              aria-label={`Annuler la séance ${r.activity_name} du ${formatDate(r.start_datetime)}`}
            >
              Annuler
            </Button>
          )
        }
        return (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => cancel(r)} disabled={cancelingId === r.id}>
              {cancelingId === r.id ? 'Annulation…' : 'Confirmer'}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConfirmId(null)} disabled={cancelingId === r.id}>
              Garder
            </Button>
          </div>
        )
      },
    },
  ]

  // Historique : une séance passée encore confirmée (le client n'est pas venu) peut être justifiée
  const historyColumns: TableColumn<Reservation>[] = [
    ...COLUMNS,
    {
      key: 'certificate',
      header: 'Absence',
      className: 'w-32',
      render: (r) => (r.status === 'CONFIRMED' ? certificateButton(r) : null),
    },
  ]

  return (
    <main className="flex flex-col gap-10 px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">Bonjour {user?.first_name}</span>
          <h1 className="m-0 text-4xl">Mes séances</h1>
        </div>
        <Button size="sm" to="/planning" arrow>
          Réserver une séance
        </Button>
      </div>

      {loading && <p className="m-0">Chargement de vos séances…</p>}
      {error && (
        <p role="alert" className="m-0 font-medium text-red-700">
          {error}
        </p>
      )}

      {!loading && !error && (
        <>
          {cancelError && (
            <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
              {cancelError}
            </p>
          )}

          {/* role="status" : la confirmation est annoncée par les lecteurs d'écran */}
          <p role="status" className="m-0 font-medium text-kl-teal empty:hidden">
            {status}
          </p>

          {certificateFor && (
            <CertificateUploadForm
              key={certificateFor.id}
              reservation={certificateFor}
              onUploaded={() => onCertificateUploaded(certificateFor)}
              onClose={() => setCertificateFor(null)}
            />
          )}

          <section className="flex flex-col gap-4">
            <h2 className="text-[23px]">À venir</h2>
            <Table
              columns={upcomingColumns}
              rows={upcoming}
              rowKey={(r) => r.id}
              caption="Séances à venir"
              emptyMessage="Aucune séance à venir. Réservez votre prochaine séance depuis le planning."
            />
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="text-[23px]">Historique</h2>
            <Table
              columns={historyColumns}
              rows={history}
              rowKey={(r) => r.id}
              caption="Séances passées ou annulées"
              emptyMessage="Aucune séance passée."
            />
          </section>
        </>
      )}
    </main>
  )
}

export default MySessionsPage
