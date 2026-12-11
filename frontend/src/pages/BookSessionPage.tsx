import { useEffect, useState, type SyntheticEvent } from 'react'
import { useOutletContext, useParams } from 'react-router-dom'

import { Button, SelectField } from '../components/kineline'
import { createReservation, startSessionCheckout } from '../services/reservations'
import { getMySubscriptions } from '../services/subscriptions'
import type { Context } from '../types/context'
import type { Reservation } from '../types/reservation'
import type { Subscription } from '../types/subscription'
import { cancelDeadline, formatDay, formatTime, reservationErrorMessage, usableSubscription } from '../utils/reservation'

/** Les deux façons de payer une séance : avec un abonnement (UC06) ou à l'unité (UC04). */
const PAYMENT_OPTIONS = [
  { value: 'subscription', label: 'Avec mon abonnement' },
  { value: 'unit', label: 'À l’unité' },
]

/** "2027-05-07" -> "07/05/2027" (sans passer par Date : pas de décalage de fuseau horaire). */
const formatDate = (isoDate: string) => isoDate.split('-').reverse().join('/')

/** « 9 séances restantes, valable jusqu'au 07/05/2027 » */
function subscriptionSummary(subscription: Subscription): string {
  const count = subscription.remaining_sessions
  const credits = `${count} séance${count > 1 ? 's' : ''} restante${count > 1 ? 's' : ''}`
  return subscription.end_date ? `${credits}, valable jusqu'au ${formatDate(subscription.end_date)}` : credits
}

// Réserver une séance (/planning/:sessionId/reserver) : clients uniquement.
const BookSessionPage = () => {
  const { sessions } = useOutletContext<Context>()
  const { sessionId } = useParams()
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [loading, setLoading] = useState(true) // les abonnements sont en cours de chargement
  const [loadError, setLoadError] = useState(false)
  const [payment, setPayment] = useState('subscription') // utilisé seulement si un abonnement est utilisable
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [reservation, setReservation] = useState<Reservation | null>(null) // remplie une fois la réservation faite

  // les abonnements du client : pour savoir s'il peut payer cette séance avec un crédit
  useEffect(() => {
    let ignore = false
    const initSubscriptions = async () => {
      try {
        const subscriptions = await getMySubscriptions()
        if (!ignore) setSubscriptions(subscriptions)
      } catch {
        if (!ignore) setLoadError(true)
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    initSubscriptions()
    return () => {
      ignore = true
    }
  }, [])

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

  // l'abonnement du client pour l'activité de cette séance, s'il est valable ce jour-là et qu'il reste un crédit
  const subscription = usableSubscription(subscriptions, session.activity_id, session.start_datetime)
  // sans abonnement utilisable, la séance ne peut être réservée qu'à l'unité
  const withSubscription = subscription !== undefined && payment === 'subscription'

  const handleSubmit = async (event: SyntheticEvent) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
            if (!withSubscription) {
        // à l'unité : on paie d'abord sur Stripe, le backend crée la réservation après le paiement
        window.location.href = await startSessionCheckout(session.id)
        return
      }
      const reservation = await createReservation(session.id, true)
      setReservation(reservation)
    } catch (error) {
      setError(reservationErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  const deadline = cancelDeadline(session.start_datetime)

  return (
    <main className="mx-auto flex max-w-md flex-col gap-8 px-6 py-16">
      <h1 className="text-4xl">{reservation ? 'Réservation confirmée' : 'Réserver une séance'}</h1>

      <div className="flex flex-col gap-1 border-l-6 border-kl-lime bg-kl-grey-100 px-4 py-3">
        <p className="m-0 text-lg font-bold text-kl-teal">{session.activity_name}</p>
        <p className="m-0">
          {formatDay(session.start_datetime)}, de {formatTime(session.start_datetime)} à {formatTime(session.end_datetime)}
        </p>
      </div>

      {reservation ? (
        <>
          <p role="status" className="m-0 font-medium text-kl-teal">
            Votre place est réservée ({reservation.with_subscription ? 'avec votre abonnement' : 'à l’unité'}).
          </p>
          <div className="flex flex-wrap gap-3">
            <Button to="/mes-seances" arrow>
              Voir mes séances
            </Button>
            <Button to="/planning" variant="outline">
              Retour au planning
            </Button>
          </div>
        </>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {error && (
            <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
              {error}
            </p>
          )}

          {loading && <p className="m-0">Vérification de votre abonnement…</p>}

          {!loading && subscription && (
            <>
              <p className="m-0 font-medium text-kl-teal">Votre abonnement : {subscriptionSummary(subscription)}.</p>
              <SelectField label="Paiement" options={PAYMENT_OPTIONS} value={payment} onChange={setPayment} disabled={submitting} />
            </>
          )}

          {!loading && !subscription && (
            <p className="m-0">
              {loadError
                ? 'Impossible de vérifier votre abonnement pour le moment : la séance sera réservée à l’unité.'
                : 'Vous n’avez pas d’abonnement valable pour cette activité à cette date : la séance sera réservée à l’unité.'}
            </p>
          )}

          <p className="m-0 text-sm">
            Vous pourrez annuler jusqu'au {formatDay(deadline)} à {formatTime(deadline)}.
          </p>

          <Button type="submit" fullWidth disabled={loading || submitting}>
                        {submitting ? 'Redirection…' : withSubscription ? 'Réserver avec mon abonnement' : 'Payer et réserver à l’unité'}
          </Button>
          <Button to="/planning" variant="outline" fullWidth>
            Retour au planning
          </Button>
        </form>
      )}
    </main>
  )
}

export default BookSessionPage
