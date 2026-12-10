import { useEffect, useState } from 'react'
import { useOutletContext, useParams } from 'react-router-dom'

import { Button, SelectField, Table, type TableColumn } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import { getFormulas, getUserSubscriptions, sellAtDesk } from '../services/subscriptions'
import { getClients } from '../services/users'
import type { UserAccount } from '../types/auth'
import type { Context } from '../types/context'
import type { Formula } from '../types/formula'
import type { Subscription } from '../types/subscription'
import { formatPrice, formatValidity, statusLabel } from '../utils/subscriptionDisplay'

const ClientDetailPage = () => {
  const { clientId = '' } = useParams()
  const { activities } = useOutletContext<Context>()
  const [client, setClient] = useState<UserAccount | null>(null)
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [today] = useState(() => new Date().toLocaleDateString('sv-SE'))

  // formulaire de vente
  const [activityId, setActivityId] = useState('')
  const [formulas, setFormulas] = useState<Formula[]>([])
  const [formulaId, setFormulaId] = useState('')
  const [selling, setSelling] = useState(false)
  const [saleError, setSaleError] = useState('')
  const [saleSuccess, setSaleSuccess] = useState('')

  const loadSubscriptions = () => getUserSubscriptions(clientId).then(setSubscriptions)

  useEffect(() => {
    let ignore = false
    Promise.all([getClients(), getUserSubscriptions(clientId)])
      .then(([clients, subscriptions]) => {
        if (ignore) return
        setClient(clients.find((c) => c.id === clientId) ?? null)
        setSubscriptions(subscriptions)
      })
      .catch(() => {
        if (!ignore) setError('Impossible de charger ce client pour le moment, réessayez plus tard.')
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [clientId])

   const chooseActivity = (id: string) => {
    setActivityId(id)
    setFormulaId('') // la formule choisie appartenait peut-être à l'ancienne activité
    setFormulas([])
    getFormulas(id).then(setFormulas).catch(() => setSaleError('Impossible de charger les formules.'))
  }

  const formula = formulas.find((f) => f.id === formulaId)

  const sell = async () => {
    if (!formula) return
    setSaleError('')
    setSaleSuccess('')
    setSelling(true)
    try {
      await sellAtDesk(clientId, formula.id)
      setSaleSuccess(`Vente enregistrée : ${formatPrice(formula.price_cents)} encaissés en espèces.`)
      setFormulaId('')
      await loadSubscriptions()
    } catch (e) {
      setSaleError(e instanceof ApiError ? e.message : 'La vente n’a pas pu être enregistrée, réessayez.')
    } finally {
      setSelling(false)
    }
  }

  const columns: TableColumn<Subscription>[] = [
    { key: 'activity', header: 'Activité', render: (s) => s.activity_name },
    { key: 'formula', header: 'Formule', secondary: true, render: (s) => s.formula_description },
    { key: 'sessions', header: 'Séances restantes', className: 'w-40', render: (s) => s.remaining_sessions },
    { key: 'validity', header: 'Validité', secondary: true, render: formatValidity },
    { key: 'status', header: 'Statut', render: (s) => statusLabel(s, today) },
  ]

  if (loading) return <main className="px-6 py-16">Chargement du client…</main>
  if (error || !client) {
    return (
      <main className="px-6 py-16">
        <p role="alert" className="m-0 font-medium text-red-700">
          {error || 'Client introuvable.'}
        </p>
      </main>
    )
  }

  return (
    <main className="mx-auto flex max-w-kl flex-col gap-10 px-6 py-16">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">Fiche client</span>
        <h1 className="m-0 text-4xl">{`${client.first_name} ${client.last_name}`}</h1>
        <p className="m-0">{client.email}</p>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-[23px]">Abonnements</h2>
        <Table
          columns={columns}
          rows={subscriptions}
          rowKey={(s) => s.id}
          caption={`Abonnements de ${client.first_name} ${client.last_name}`}
          emptyMessage="Aucun abonnement."
        />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-[23px]">Vendre un abonnement (espèces)</h2>
        <div className="flex flex-wrap items-end gap-4">
          <SelectField
            label="Activité"
            options={activities.map((a) => ({ value: a.activity_id, label: a.activity_name }))}
            value={activityId}
            onChange={chooseActivity}
            className="min-w-56"
          />
          <SelectField
            label="Formule"
            options={formulas.map((f) => ({ value: f.id, label: `${f.description} — ${formatPrice(f.price_cents)}` }))}
            value={formulaId}
            onChange={setFormulaId}
            disabled={formulas.length === 0}
            className="min-w-80"
          />
          <Button onClick={sell} disabled={!formula || selling}>
            {formula ? `Encaisser ${formatPrice(formula.price_cents)}` : 'Encaisser'}
          </Button>
        </div>
        {saleError && (
          <p role="alert" className="m-0 font-medium text-red-700">
            {saleError}
          </p>
        )}
        {saleSuccess && (
          <p role="status" className="m-0 font-medium text-kl-teal">
            {saleSuccess}
          </p>
        )}
      </section>
    </main>
  )
}

export default ClientDetailPage