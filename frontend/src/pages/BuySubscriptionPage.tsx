import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import { Button, Table, type TableColumn } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import { getFormulas, startCheckout } from '../services/subscriptions'
import type { Context } from '../types/context'
import type { Formula } from '../types/formula'
import { formatPrice } from '../utils/subscriptionDisplay'

const BuySubscriptionPage = () => {
    const { activities } = useOutletContext<Context>()
    const [formulas, setFormulas] = useState<Formula[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [buyingId, setBuyingId] = useState<string | null>(null)

    useEffect(() => {
    if (activities.length === 0) return
    let ignore = false
    Promise.all(activities.map((activity) => getFormulas(activity.activity_id)))
      .then((lists) => {
        if (!ignore) setFormulas(lists.flat())
      })
      .catch(() => {
        if (!ignore) setError('Impossible de charger les formules pour le moment, réessayez plus tard.')
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [activities])

  const buy = async (formula: Formula) => {
    setError('')
    setBuyingId(formula.id)
    try {
      const url = await startCheckout(formula.id)
      window.location.href = url // on quitte l'application : Stripe nous renverra sur /payment/success ou /payment/cancel
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Le paiement n’a pas pu démarrer, réessayez plus tard.')
      setBuyingId(null)
    }
  }

  const columns: TableColumn<Formula>[] = [
    { key: 'formula', header: 'Formule', render: (f) => f.description },
    { key: 'sessions', header: 'Séances', secondary: true, render: (f) => f.session_count },
    { key: 'price', header: 'Prix', className: 'w-32', render: (f) => formatPrice(f.price_cents) },
    {
      key: 'buy',
      header: '',
      className: 'w-40',
      render: (f) => (
        <Button size="sm" onClick={() => buy(f)} disabled={buyingId !== null}>
          {buyingId === f.id ? 'Redirection…' : 'Acheter'}
        </Button>
      ),
    },
  ]

  return (
    <main className="mx-auto flex max-w-kl flex-col gap-10 px-6 py-16">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">Abonnements</span>
        <h1 className="m-0 text-4xl">Acheter un abonnement</h1>
        <p className="m-0">
          Si vous avez déjà un abonnement en cours pour cette activité, le nouveau s’activera dès que le premier sera
          épuisé ou expiré.
        </p>
      </div>

      {loading && <p className="m-0">Chargement des formules…</p>}
      {error && (
        <p role="alert" className="m-0 font-medium text-red-700">
          {error}
        </p>
      )}

      {!loading &&
        activities.map((activity) => (
          <section key={activity.activity_id} className="flex flex-col gap-4">
            <h2 className="text-[23px]">{activity.activity_name}</h2>
            <Table
              columns={columns}
              rows={formulas.filter((f) => f.activity_id === activity.activity_id)}
              rowKey={(f) => f.id}
              caption={`Formules ${activity.activity_name}`}
              emptyMessage="Aucune formule en vente pour cette activité."
            />
          </section>
        ))}
    </main>
  )
}

export default BuySubscriptionPage
