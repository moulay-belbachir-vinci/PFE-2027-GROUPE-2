import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import { Button, Table, type TableColumn } from '../components/kineline'
import { getMySubscriptions } from '../services/subscriptions'
import type { Context } from '../types/context'
import type { Subscription } from '../types/subscription'
import { formatDate, statusLabel } from '../utils/subscriptionDisplay'

const MySubscriptionsPage = () => {
  const { user } = useOutletContext<Context>()
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [today] = useState(() => new Date().toLocaleDateString('sv-SE')) // "AAAA-MM-JJ"

  useEffect(() => {
    let ignore = false
    getMySubscriptions()
      .then((data) => {
        if (!ignore) setSubscriptions(data)
      })
      .catch(() => {
        if (!ignore) setError('Impossible de charger vos abonnements pour le moment, réessayez plus tard.')
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [])

  const current = subscriptions.filter((s) => s.status !== 'ended')
  const history = subscriptions.filter((s) => s.status === 'ended')

  const columns: TableColumn<Subscription>[] = [
    { key: 'activity', header: 'Activité', render: (s) => s.activity_name },
    { key: 'formula', header: 'Formule', secondary: true, render: (s) => s.formula_description },
    { key: 'sessions', header: 'Séances restantes', className: 'w-40', render: (s) => s.remaining_sessions },
    {
      key: 'validity',
      header: 'Validité',
      secondary: true,
      render: (s) =>
        s.start_date && s.end_date ? `du ${formatDate(s.start_date)} au ${formatDate(s.end_date)}` : '—',
    },
    { key: 'status', header: 'Statut', render: (s) => statusLabel(s, today) },
  ]

  return (
    <main className="mx-auto flex max-w-kl flex-col gap-10 px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">Bonjour {user?.first_name}</span>
          <h1 className="m-0 text-4xl">Mes abonnements</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button size="sm" to="/abonnements" arrow>
            Acheter un abonnement
          </Button>
          <Button size="sm" variant="outline" to="/report-abonnement">
            Demander un report
          </Button>
        </div>
      </div>

      {loading && <p className="m-0">Chargement de vos abonnements…</p>}
      {error && (
        <p role="alert" className="m-0 font-medium text-red-700">
          {error}
        </p>
      )}

      {!loading && !error && (
        <>
          <section className="flex flex-col gap-4">
            <h2 className="text-[23px]">En cours</h2>
            <Table
              columns={columns}
              rows={current}
              rowKey={(s) => s.id}
              caption="Abonnements en cours"
              emptyMessage="Aucun abonnement en cours. Achetez-en un pour réserver vos séances."
            />
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="text-[23px]">Historique</h2>
            <Table
              columns={columns}
              rows={history}
              rowKey={(s) => s.id}
              caption="Abonnements terminés"
              emptyMessage="Aucun abonnement terminé."
            />
          </section>
        </>
      )}
    </main>
  )
}

export default MySubscriptionsPage