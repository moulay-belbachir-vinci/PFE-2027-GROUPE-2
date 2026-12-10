import { useEffect, useState } from 'react'
import { useOutletContext, useParams } from 'react-router-dom'
import { Button, SelectField, Table, TextField, type TableColumn } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import { extendSubscription, getFormulas, getUserSubscriptions, sellAtDesk } from '../services/subscriptions'
import { getClients } from '../services/users'
import type { UserAccount } from '../types/auth'
import type { Context } from '../types/context'
import type { Formula } from '../types/formula'
import type { Subscription } from '../types/subscription'
import { formatDate, formatPrice, formatValidity, statusLabel } from '../utils/subscriptionDisplay'

const ClientDetailPage = () => {
  const { clientId = '' } = useParams()
  const { activities, user } = useOutletContext<Context>()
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

  // prolongation (admin) : UC22
  const [extendId, setExtendId] = useState('')
  const [extendDays, setExtendDays] = useState('')
  const [extending, setExtending] = useState(false)
  const [extendError, setExtendError] = useState('')
  const [extendSuccess, setExtendSuccess] = useState('')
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
  
  
  // seul un abonnement actif peut être prolongé (même règle que le backend)
  const extendable = subscriptions.filter((s) => s.status === 'active')

  const extend = async () => {
    setExtendError('')
    setExtendSuccess('')
    setExtending(true)
    try {
      const updated = await extendSubscription(extendId, Number(extendDays))
      setExtendSuccess(
        `Abonnement prolongé de ${extendDays} jour(s)${updated.end_date ? `, jusqu'au ${formatDate(updated.end_date)}` : ''}.`,
      )
      setExtendId('')
      setExtendDays('')
      await loadSubscriptions()
    } catch (e) {
      setExtendError(e instanceof ApiError ? e.message : 'La prolongation a échoué, réessayez.')
    } finally {
      setExtending(false)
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
          
      {user?.role === 'admin' && (
        <section className="flex flex-col gap-4">
          <h2 className="text-[23px]">Prolonger un abonnement</h2>
          <p className="m-0 text-sm">
            Geste commercial, maladie, fermeture du centre… La date de fin est repoussée, les séances restent les mêmes.
          </p>
          <div className="flex flex-wrap items-end gap-4">
            <SelectField
              label="Abonnement actif"
              options={extendable.map((s) => ({
                value: s.id,
                label: `${s.activity_name} : ${s.formula_description}${s.end_date ? ` (fin ${formatDate(s.end_date)})` : ''}`,
              }))}
              value={extendId}
              onChange={setExtendId}
              disabled={extendable.length === 0}
              className="min-w-80"
            />
            <TextField
              label="Jours"
              type="number"
              min={1}
              max={365}
              value={extendDays}
              onChange={(e) => setExtendDays(e.target.value)}
              className="w-28"
            />
            <Button onClick={extend} disabled={!extendId || !extendDays || extending}>
              Prolonger
            </Button>
          </div>
          {extendable.length === 0 && <p className="m-0 text-sm">Aucun abonnement actif à prolonger.</p>}
          {extendError && (
            <p role="alert" className="m-0 font-medium text-red-700">
              {extendError}
            </p>
          )}
          {extendSuccess && (
            <p role="status" className="m-0 font-medium text-kl-teal">
              {extendSuccess}
            </p>
          )}
        </section>
      )}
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