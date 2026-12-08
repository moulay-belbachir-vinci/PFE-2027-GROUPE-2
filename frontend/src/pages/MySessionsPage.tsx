import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import { Button, Table, type TableColumn } from '../components/kineline'
import { getMyReservations } from '../services/reservations'
import type { Context } from '../types/context'
import type { Reservation } from '../types/reservation'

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

  return (
    <main className="mx-auto flex max-w-kl flex-col gap-10 px-6 py-16">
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
          <section className="flex flex-col gap-4">
            <h2 className="text-[23px]">À venir</h2>
            <Table
              columns={COLUMNS}
              rows={upcoming}
              rowKey={(r) => r.id}
              caption="Séances à venir"
              emptyMessage="Aucune séance à venir. Réservez votre prochaine séance depuis le planning."
            />
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="text-[23px]">Historique</h2>
            <Table
              columns={COLUMNS}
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
