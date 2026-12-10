import { useEffect, useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router-dom'

import { Button, PasswordField, StatCard, Table, type TableColumn } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import { changePassword } from '../services/auth'
import { getMyReservations } from '../services/reservations'
import { getMySubscriptions } from '../services/subscriptions'
import type { Context } from '../types/context'
import type { Reservation } from '../types/reservation'
import type { Subscription, SubscriptionStatus } from '../types/subscription'
import { greeting } from '../utils/dashboard'
import { MIN_PASSWORD_LENGTH } from '../utils/password'
import { formatDay, formatTime } from '../utils/reservation'

/** Nombre de prochaines séances affichées (toutes sont sur « Mes séances »). */
const NEXT_RESERVATIONS = 5

const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: 'Actif',
  pending_activation: 'En attente',
  ended: 'Terminé',
}

/** "2026-12-31" -> "31/12/2026" (sans passer par Date : pas de décalage de fuseau horaire). */
const formatDate = (isoDate: string) => isoDate.split('-').reverse().join('/')

/** Crédits restants lisibles : `null` = illimité (abonnement annuel). */
const credits = (subscription: Subscription) => {
  const count = subscription.remaining_sessions
  if (count === null) return 'Illimité'
  return `${count} séance${count > 1 ? 's' : ''}`
}

const validity = (subscription: Subscription) =>
  subscription.start_date && subscription.end_date
    ? `Du ${formatDate(subscription.start_date)} au ${formatDate(subscription.end_date)}`
    : 'Commence à la première séance'

const RESERVATION_COLUMNS: TableColumn<Reservation>[] = [
  { key: 'activity', header: 'Activité', render: (r) => r.activity_name },
  { key: 'day', header: 'Jour', render: (r) => <span className="first-letter:uppercase">{formatDay(r.start_datetime)}</span> },
  { key: 'hours', header: 'Horaire', render: (r) => `${formatTime(r.start_datetime)} - ${formatTime(r.end_datetime)}` },
  { key: 'payment', header: 'Paiement', secondary: true, render: (r) => (r.with_subscription ? 'Abonnement' : 'À l’unité') },
]

// Espace client (/espace) : réservé aux clients (pas au personnel).
// Tableau de bord : prochaines séances réservées, abonnements et changement de mot de passe.
const ClientSpacePage = () => {
  const { user, activities } = useOutletContext<Context>()
  const [now] = useState(() => Date.now())
  const [reservations, setReservations] = useState<Reservation[] | null>(null)
  const [reservationsError, setReservationsError] = useState(false)
  const [subscriptions, setSubscriptions] = useState<Subscription[] | null>(null)
  const [subscriptionsError, setSubscriptionsError] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [passwordSuccess, setPasswordSuccess] = useState('')
  const [submittingPassword, setSubmittingPassword] = useState(false)

  // deux chargements indépendants : si l'un échoue, l'autre partie de la page reste utilisable
  useEffect(() => {
    let ignore = false
    getMyReservations()
      .then((data) => !ignore && setReservations(data))
      .catch(() => !ignore && setReservationsError(true))
    getMySubscriptions()
      .then((data) => !ignore && setSubscriptions(data))
      .catch(() => !ignore && setSubscriptionsError(true))
    return () => {
      ignore = true
    }
  }, [])

  const confirmed = (reservations ?? []).filter((r) => r.status === 'CONFIRMED')
  const upcoming = confirmed
    .filter((r) => new Date(r.start_datetime).getTime() >= now)
    .sort((a, b) => a.start_datetime.localeCompare(b.start_datetime))
  const attended = confirmed.length - upcoming.length
  const next = upcoming[0]

  const active = (subscriptions ?? []).filter((s) => s.status === 'active')
  // les abonnements en cours d'abord, les terminés à la fin (le backend les trie déjà du plus récent au plus ancien)
  const shownSubscriptions = [...(subscriptions ?? [])].sort(
    (a, b) => Number(a.status === 'ended') - Number(b.status === 'ended'),
  )

  const activityName = (activityId: string) =>
    activities.find((activity) => activity.activity_id === activityId)?.activity_name ?? '-'

  const subscriptionColumns: TableColumn<Subscription>[] = [
    { key: 'activity', header: 'Activité', render: (s) => activityName(s.activity_id) },
    {
      key: 'status',
      header: 'Statut',
      className: 'w-28 sm:w-36',
      render: (s) => (
        <span className={s.status === 'ended' ? 'font-semibold' : 'font-semibold text-kl-teal'}>
          {SUBSCRIPTION_STATUS_LABELS[s.status]}
        </span>
      ),
    },
    { key: 'credits', header: 'Crédits restants', render: credits },
    { key: 'validity', header: 'Validité', secondary: true, render: validity },
  ]

  const loadingValue = (error: boolean, value: number | string, loaded: boolean) => (error ? '-' : loaded ? value : null)

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPasswordError('')
    setPasswordSuccess('')

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordError(`Le nouveau mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`)
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Les deux nouveaux mots de passe ne correspondent pas.')
      return
    }

    setSubmittingPassword(true)
    try {
      const response = await changePassword(currentPassword, newPassword)
      setPasswordSuccess(response.message)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      setPasswordError(
        err instanceof ApiError
          ? err.message
          : 'Impossible de modifier le mot de passe pour le moment.',
      )
    } finally {
      setSubmittingPassword(false)
    }
  }

  return (
    <main className="flex flex-col gap-10 px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">Mon espace</span>
          <h1 className="m-0 text-4xl">
            {greeting(new Date(now))} {user?.first_name}
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button size="sm" to="/planning">
            Réserver une séance
          </Button>
          <Button size="sm" variant="outline" to="/mes-seances">
            Mes séances
          </Button>
        </div>
      </div>

      <section aria-label="Chiffres clés" className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <StatCard
          tone="teal"
          label="Prochaine séance"
          value={loadingValue(reservationsError, next ? formatTime(next.start_datetime) : '-', reservations !== null)}
          hint={
            reservationsError ? (
              'Chargement impossible'
            ) : next ? (
              <span className="first-letter:uppercase">
                {next.activity_name}, {formatDay(next.start_datetime)}
              </span>
            ) : reservations !== null ? (
              'Aucune séance réservée'
            ) : undefined
          }
        />
        <StatCard
          label="Séances à venir"
          value={loadingValue(reservationsError, upcoming.length, reservations !== null)}
          hint="Réservées et confirmées"
        />
        <StatCard
          label="Séances suivies"
          value={loadingValue(reservationsError, attended, reservations !== null)}
          hint="Depuis votre inscription"
        />
        <StatCard
          label="Abonnements actifs"
          value={loadingValue(subscriptionsError, active.length, subscriptions !== null)}
          hint={
            subscriptionsError
              ? 'Chargement impossible'
              : active.length > 0
                ? active.map((s) => `${activityName(s.activity_id)} : ${credits(s).toLowerCase()}`).join(', ')
                : undefined
          }
        />
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="m-0 text-2xl">Mes prochaines séances</h2>
          <Button size="sm" variant="ghost" arrow to="/mes-seances">
            Voir tout
          </Button>
        </div>
        {reservationsError ? (
          <p role="alert" className="m-0 font-medium text-red-700">
            Impossible de charger vos séances pour le moment, réessayez plus tard.
          </p>
        ) : reservations === null ? (
          <p className="m-0">Chargement de vos séances…</p>
        ) : (
          <Table
            columns={RESERVATION_COLUMNS}
            rows={upcoming.slice(0, NEXT_RESERVATIONS)}
            rowKey={(r) => r.id}
            caption="Mes prochaines séances"
            emptyMessage="Aucune séance à venir. Réservez votre place depuis le planning."
          />
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="m-0 text-2xl">Mes abonnements</h2>
          <Button size="sm" variant="ghost" arrow to="/report-abonnement">
            Demander un report
          </Button>
        </div>
        {subscriptionsError ? (
          <p role="alert" className="m-0 font-medium text-red-700">
            Impossible de charger vos abonnements pour le moment, réessayez plus tard.
          </p>
        ) : subscriptions === null ? (
          <p className="m-0">Chargement de vos abonnements…</p>
        ) : (
          <Table
            columns={subscriptionColumns}
            rows={shownSubscriptions}
            rowKey={(s) => s.id}
            caption="Mes abonnements"
            emptyMessage="Vous n'avez pas encore d'abonnement : vos séances sont payées à l'unité."
          />
        )}
      </section>

      <section className="max-w-lg border-l-4 border-kl-teal bg-kl-grey-100 p-6">
        <h2 className="mt-0 mb-2 text-2xl">Changer mon mot de passe</h2>
        <p className="mt-0 mb-6 text-sm text-kl-grey-500">
          Vous êtes connecté : modifiez votre mot de passe directement sans vérification par e-mail.
        </p>

        <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-5">
          {passwordError && (
            <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
              {passwordError}
            </p>
          )}
          {passwordSuccess && (
            <p className="m-0 border-l-6 border-kl-teal bg-white px-4 py-3 font-medium text-kl-teal">
              {passwordSuccess}
            </p>
          )}

          <PasswordField
            label="Mot de passe actuel"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            disabled={submittingPassword}
          />

          <div className="flex flex-col gap-1">
            <PasswordField
              label="Nouveau mot de passe"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              disabled={submittingPassword}
            />
            <span className="text-xs text-kl-grey-500">{MIN_PASSWORD_LENGTH} caractères minimum</span>
          </div>

          <PasswordField
            label="Confirmer le nouveau mot de passe"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            disabled={submittingPassword}
          />

          <Button
            type="submit"
            disabled={submittingPassword || !currentPassword || !newPassword || !confirmPassword}
          >
            {submittingPassword ? 'Enregistrement…' : 'Enregistrer le nouveau mot de passe'}
          </Button>
        </form>
      </section>
    </main>
  )
}

export default ClientSpacePage
