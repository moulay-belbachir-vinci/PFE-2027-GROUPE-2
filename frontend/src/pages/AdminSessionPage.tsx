import { useEffect, useState, type SyntheticEvent } from 'react'
import { useOutletContext, useParams } from 'react-router-dom'

import { Button, SelectField, Table, type TableColumn } from '../components/kineline'
import {
  cancelReservation,
  cancelSession,
  createReservationAsAdmin,
  getSessionParticipants,
  payReservationCash
} from '../services/reservations'
import { getClients } from '../services/users'
import type { UserAccount } from '../types/auth'
import type { Context } from '../types/context'
import type { Participant } from '../types/reservation'
import { formatDay, formatTime, reservationErrorMessage } from '../utils/reservation'
import { formatPrice } from '../utils/subscriptionDisplay'

const PAYMENT_OPTIONS = [
  { value: 'unit', label: 'À l’unité' },
  { value: 'subscription', label: 'Avec abonnement' },
]

const fullName = (person: { first_name: string; last_name: string }) => `${person.first_name} ${person.last_name}`

/** Même ordre que le backend : nom puis prénom. */
const byName = (a: Participant, b: Participant) =>
  a.last_name.localeCompare(b.last_name, 'fr') || a.first_name.localeCompare(b.first_name, 'fr')

// Gestion d'une séance (/seances/:sessionId) : le personnel (étudiants et admins).
// L'admin y voit les inscrits, inscrit un client (UC18), en retire un (UC19) ou annule la séance (UC20).
const AdminSessionPage = () => {
    const { sessions, refreshSessions, user } = useOutletContext<Context>()
  const isAdmin = user?.role === 'admin' // retirer un inscrit et annuler la séance : admin uniquement
  const { sessionId } = useParams()
  const [participants, setParticipants] = useState<Participant[]>([])
  const [clients, setClients] = useState<UserAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [clientId, setClientId] = useState('') // client choisi dans la liste
  const [payment, setPayment] = useState('unit')
  const [busy, setBusy] = useState(false) // une action est en cours d'envoi
  const [confirmCancel, setConfirmCancel] = useState(false) // « Annuler la séance » demande une confirmation
  const [error, setError] = useState('') // échec de la dernière action
  const [status, setStatus] = useState('') // confirmation de la dernière action

  useEffect(() => {
    if (!sessionId) return
    let ignore = false
    const initPage = async () => {
      try {
        const [participants, clients] = await Promise.all([getSessionParticipants(sessionId), getClients()])
        if (ignore) return
        setParticipants(participants)
        setClients(clients)
      } catch {
        if (!ignore) setLoadError('Impossible de charger les inscrits pour le moment, réessayez plus tard.')
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    initPage()
    return () => {
      ignore = true
    }
  }, [sessionId])

  // la séance vient du planning déjà chargé par App (contexte)
  const session = sessions.find((session) => session.id === sessionId)

  if (!session) {
    return (
      <main className="mx-auto flex max-w-md flex-col items-start gap-6 px-6 py-16">
        <h1 className="text-4xl">Séance introuvable</h1>
        <p className="m-0">Cette séance n'existe pas ou n'est plus au planning.</p>
        <Button to="/planning" variant="secondary" arrow>
          Retour au planning
        </Button>
      </main>
    )
  }

  const planned = session.status === 'PLANNED'

  // les clients qu'on peut encore inscrire : ceux qui ne le sont pas déjà
  const availableClients = clients.filter((client) => !participants.some((p) => p.user_id === client.id))
  const clientOptions = availableClients.map((client) => ({ value: client.id, label: fullName(client) }))
  // tant que l'admin n'a rien choisi (ou que son choix vient d'être inscrit) : le premier de la liste
  const selectedClient = availableClients.find((client) => client.id === clientId) ?? availableClients[0]

  /** Lance une action, puis affiche sa confirmation ou son erreur. */
  const run = async (action: () => Promise<string>) => {
    setError('')
    setStatus('')
    setBusy(true)
    try {
      setStatus(await action())
    } catch (error) {
      setError(reservationErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  // UC18 : l'admin inscrit un client
  const addClient = (event: SyntheticEvent) => {
    event.preventDefault()
    if (!selectedClient) return
    run(async () => {
      const reservation = await createReservationAsAdmin(selectedClient.id, session.id, payment === 'subscription')
      const added: Participant = {
        reservation_id: reservation.id,
        user_id: selectedClient.id,
        first_name: selectedClient.first_name,
        last_name: selectedClient.last_name,
        email: selectedClient.email,
        with_subscription: reservation.with_subscription,
        paid: false, // un client qu'on vient d'inscrire n'a pas encore payé
      }
      setParticipants((participants) => [...participants, added].sort(byName))
      return `${fullName(selectedClient)} est inscrit à la séance.`
    })
  }

  // UC19 : l'admin retire un client
  const removeParticipant = (participant: Participant) =>
    run(async () => {
      await cancelReservation(participant.reservation_id)
      setParticipants((participants) => participants.filter((p) => p.reservation_id !== participant.reservation_id))
      return `${fullName(participant)} est retiré de la séance.`
    })

  // UC20 : l'admin annule la séance
  const cancelWholeSession = () =>
    run(async () => {
      setConfirmCancel(false)
      const { canceled_reservations: count } = await cancelSession(session.id)
      setParticipants([])
      await refreshSessions() // le planning (contexte) affiche maintenant la séance comme annulée
      return `Séance annulée : ${count} réservation${count > 1 ? 's' : ''} annulée${count > 1 ? 's' : ''}.`
    })

  const payCash = (participant: Participant) =>
    run(async () => {
      const payment = await payReservationCash(participant.reservation_id)
      setParticipants((list) => list.map((p) => (p.reservation_id === participant.reservation_id ? { ...p, paid: true } : p)))
      return `${fullName(participant)} : ${formatPrice(payment.amount_cents)} encaissés en espèces.`
  })

  const columns: TableColumn<Participant>[] = [
    { key: 'name', header: 'Nom', render: (participant) => <span>{fullName(participant)}</span> },
    { key: 'email', header: 'Email', secondary: true, render: (participant) => participant.email },
    {
      key: 'payment',
      header: 'Paiement',
      render: (participant) =>
        participant.with_subscription ? (
          'Abonnement'
        ) : participant.paid ? (
          <span className="font-semibold text-kl-teal">À l’unité : payée</span>
        ) : (
          <Button size="sm" onClick={() => payCash(participant)} disabled={busy}>
            Encaisser
          </Button>
        ),
    },
    {
      key: 'remove',
      header: 'Action',
      className: 'w-28 sm:w-36',
      render: (participant) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => removeParticipant(participant)}
          disabled={busy}
          aria-label={`Retirer ${fullName(participant)}`}
        >
          Retirer
        </Button>
      ),
    },
  ]

  return (
    <main className="flex flex-col gap-8 px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">{session.activity_name}</span>
          <h1 className="m-0 text-4xl">Séance du {formatDay(session.start_datetime)}</h1>
          <p className="m-0">
            De {formatTime(session.start_datetime)} à {formatTime(session.end_datetime)}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {planned && isAdmin && !confirmCancel && (
            <Button size="sm" variant="secondary" onClick={() => setConfirmCancel(true)} disabled={busy}>
              Annuler la séance
            </Button>
          )}
          <Button to="/planning" size="sm" variant="outline">
            Planning
          </Button>
        </div>
      </div>

      {confirmCancel && (
        <div className="flex flex-col gap-4 border-l-6 border-red-700 bg-red-50 px-4 py-3">
          <p className="m-0 font-medium text-red-700">
            Annuler cette séance ? Toutes les réservations seront annulées et les inscrits prévenus.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button size="sm" variant="secondary" onClick={cancelWholeSession}>
              Oui, annuler la séance
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConfirmCancel(false)}>
              Non, la garder
            </Button>
          </div>
        </div>
      )}

      {!planned && <p className="m-0 font-medium text-red-700">Cette séance est annulée ou terminée : elle ne peut plus être modifiée.</p>}

      {loading && <p className="m-0">Chargement des inscrits…</p>}

      {loadError && (
        <p role="alert" className="m-0 font-medium text-red-700">
          {loadError}
        </p>
      )}

      {!loading && !loadError && (
        <>
          {planned &&
            (availableClients.length > 0 ? (
              <form onSubmit={addClient} className="flex flex-wrap items-end gap-4">
                <SelectField
                  label="Client à inscrire"
                  options={clientOptions}
                  value={selectedClient?.id}
                  onChange={setClientId}
                  disabled={busy}
                  className="w-full max-w-72"
                />
                <SelectField
                  label="Paiement"
                  options={PAYMENT_OPTIONS}
                  value={payment}
                  onChange={setPayment}
                  disabled={busy}
                  className="w-full max-w-56"
                />
                <Button type="submit" disabled={busy}>
                  Inscrire
                </Button>
              </form>
            ) : (
              <p className="m-0 text-sm">Tous les clients sont déjà inscrits à cette séance.</p>
            ))}

          {error && (
            <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
              {error}
            </p>
          )}

          {/* role="status" : la confirmation est annoncée par les lecteurs d'écran */}
          <p role="status" className="m-0 font-medium text-kl-teal empty:hidden">
            {status}
          </p>

          <p className="m-0 text-sm" aria-live="polite">
            {participants.length} inscrit{participants.length > 1 ? 's' : ''} sur {session.capacity} places
          </p>

          <Table
            columns={planned && isAdmin ? columns : columns.filter((column) => column.key !== 'remove')}
            rows={participants}
            rowKey={(participant) => participant.reservation_id}
            caption="Inscrits à la séance"
            emptyMessage="Aucun inscrit."
          />
        </>
      )}
    </main>
  )
}

export default AdminSessionPage
