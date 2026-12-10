import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import { Button, SelectField, Table, TextField, type TableColumn } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import {
  createFormula,
  deactivateFormula,
  getSingleSessionPrices,
  updateFormula,
  updateSingleSessionPrice,
} from '../services/formulas'
import { getFormulas } from '../services/subscriptions'
import type { Context } from '../types/context'
import type { Formula, SingleSessionPrice } from '../types/formula'
import { formatPrice } from '../utils/subscriptionDisplay'
import { formatValidityInput, parseValidity, validityLabel, type ValidityUnit } from '../utils/validity'

/** "13,50" ou "13.5" -> 1350 ; NaN si la saisie n'est pas un nombre */
const toCents = (euros: string) => Math.round(Number(euros.replace(',', '.')) * 100)

const UNIT_OPTIONS = [
  { value: 'weeks', label: 'Semaines' },
  { value: 'months', label: 'Mois' },
  { value: 'years', label: 'Années' },
]

const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : 'L’opération a échoué, réessayez.')


// Tarifs (/admin/tarifs) : l'admin gère les formules et le prix d'une séance à l'unité.
// Les clients qui ont déjà acheté ne sont pas touchés : le prix et la durée sont copiés à l'achat.
const AdminPricingPage = () => {
  const { activities } = useOutletContext<Context>()
  const [formulas, setFormulas] = useState<Formula[]>([])
  const [prices, setPrices] = useState<SingleSessionPrice[]>([])
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({}) // activity_id -> "13,00"
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // formulaire : editingId = null -> nouvelle formule, sinon modification de cette formule
  const [editingId, setEditingId] = useState<string | null>(null)
  const [activityId, setActivityId] = useState('')
  const [description, setDescription] = useState('')
  const [sessionCount, setSessionCount] = useState('')
  const [price, setPrice] = useState('')
  const [validityAmount, setValidityAmount] = useState('')
  const [validityUnit, setValidityUnit] = useState<ValidityUnit>('weeks')

  const load = async () => {
    const [lists, prices] = await Promise.all([
      Promise.all(activities.map((a) => getFormulas(a.activity_id))),
      getSingleSessionPrices(),
    ])
    setFormulas(lists.flat())
    setPrices(prices)
    setPriceInputs(
      Object.fromEntries(prices.map((p) => [p.activity_id, p.price_cents === null ? '' : (p.price_cents / 100).toFixed(2)])),
    )
  }

  useEffect(() => {
    if (activities.length === 0) return
    load()
      .catch(() => setError('Impossible de charger les tarifs pour le moment.'))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activities])

  const resetForm = () => {
    setEditingId(null)
    setDescription('')
    setSessionCount('')
    setPrice('')
    setValidityAmount('')
    setValidityUnit('weeks')
  }

  const startEdit = (formula: Formula) => {
    const validity = parseValidity(formula.validity)
    setEditingId(formula.id)
    setActivityId(formula.activity_id)
    setDescription(formula.description)
    setSessionCount(String(formula.session_count))
    setPrice((formula.price_cents / 100).toFixed(2))
    setValidityAmount(String(validity.amount))
    setValidityUnit(validity.unit)
    setMessage('')
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' }) // le formulaire est en haut de la page
  }

    const saveFormula = async () => {
    setError('')
    setMessage('')
    const input = {
      description: description.trim(),
      session_count: Number(sessionCount),
      price_cents: toCents(price),
      validity: formatValidityInput({ amount: Number(validityAmount), unit: validityUnit }),
    }
    try {
      if (editingId) await updateFormula(editingId, input)
      else await createFormula(activityId, input)
      setMessage(editingId ? 'Formule modifiée.' : 'Formule ajoutée.')
      resetForm()
      await load()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const retire = async (formula: Formula) => {
    if (!window.confirm(`Retirer « ${formula.description} » de la vente ? Les abonnements déjà vendus ne changent pas.`)) return
    try {
      await deactivateFormula(formula.id)
      setMessage('Formule retirée de la vente.')
      await load()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const saveSingleSessionPrice = async (activityId: string) => {
    setError('')
    setMessage('')
    try {
      await updateSingleSessionPrice(activityId, toCents(priceInputs[activityId] ?? ''))
      setMessage('Prix à la séance enregistré.')
      await load()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const columns: TableColumn<Formula>[] = [
    { key: 'description', header: 'Formule', render: (f) => f.description },
    { key: 'sessions', header: 'Séances', secondary: true, render: (f) => f.session_count },
    { key: 'validity', header: 'Durée', secondary: true, render: (f) => validityLabel(parseValidity(f.validity)) },
    { key: 'price', header: 'Prix', className: 'w-28', render: (f) => formatPrice(f.price_cents) },
    {
      key: 'actions',
      header: '',
      className: 'w-56',
      render: (f) => (
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => startEdit(f)}>
            Modifier
          </Button>
          <Button size="sm" variant="ghost" onClick={() => retire(f)}>
            Retirer
          </Button>
        </div>
      ),
    },
  ]

    if (loading) return <main className="px-6 py-16">Chargement des tarifs…</main>

  return (
    <main className="mx-auto flex max-w-kl flex-col gap-10 px-6 py-16">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">Administration</span>
        <h1 className="m-0 text-4xl">Tarifs</h1>
        <p className="m-0">Les clients ayant déjà acheté gardent le prix et la durée de leur achat.</p>
      </div>

      {error && <p role="alert" className="m-0 font-medium text-red-700">{error}</p>}
      {message && <p role="status" className="m-0 font-medium text-kl-teal">{message}</p>}

      <section className="flex flex-col gap-4 border-2 border-kl-teal p-6">
        <h2 className="text-[23px]">{editingId ? 'Modifier la formule' : 'Nouvelle formule'}</h2>
        <div className="flex flex-wrap items-end gap-4">
          <SelectField
            label="Activité"
            options={activities.map((a) => ({ value: a.activity_id, label: a.activity_name }))}
            value={activityId}
            onChange={setActivityId}
            disabled={editingId !== null}
            className="min-w-48"
          />
          <TextField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} className="min-w-72" />
          <TextField label="Séances" type="number" min={1} value={sessionCount} onChange={(e) => setSessionCount(e.target.value)} className="w-28" />
          <TextField label="Prix (€)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="w-32" />
          <TextField label="Durée" type="number" min={1} value={validityAmount} onChange={(e) => setValidityAmount(e.target.value)} className="w-24" />
          <SelectField label="Unité" options={UNIT_OPTIONS} value={validityUnit} onChange={(v) => setValidityUnit(v as ValidityUnit)} className="w-40" />
        </div>
        <div className="flex gap-3">
          <Button onClick={saveFormula} disabled={!activityId}>
            {editingId ? 'Enregistrer' : 'Ajouter'}
          </Button>
          {editingId && (
            <Button variant="outline" onClick={resetForm}>
              Annuler
            </Button>
          )}
        </div>
      </section>

      {activities.map((activity) => {
        const singlePrice = prices.find((p) => p.activity_id === activity.activity_id)
        return (
          <section key={activity.activity_id} className="flex flex-col gap-4">
            <h2 className="text-[23px]">{activity.activity_name}</h2>
            <div className="flex flex-wrap items-end gap-3">
              <TextField
                label="Prix d’une séance à l’unité (€)"
                inputMode="decimal"
                value={priceInputs[activity.activity_id] ?? ''}
                onChange={(e) => setPriceInputs({ ...priceInputs, [activity.activity_id]: e.target.value })}
                className="w-64"
              />
              <Button size="sm" variant="outline" onClick={() => saveSingleSessionPrice(activity.activity_id)}>
                Enregistrer le prix
              </Button>
              {singlePrice?.price_cents != null && (
                <span className="text-sm">Actuel : {formatPrice(singlePrice.price_cents)}</span>
              )}
            </div>
            <Table
              columns={columns}
              rows={formulas.filter((f) => f.activity_id === activity.activity_id)}
              rowKey={(f) => f.id}
              caption={`Formules ${activity.activity_name}`}
              emptyMessage="Aucune formule en vente."
            />
          </section>
        )
      })}
    </main>
  )
}

export default AdminPricingPage