import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import { Button, StatCard, Table, type TableColumn } from '../components/kineline'
import { getSessionParticipants } from '../services/reservations'
import { getClients, getUsers } from '../services/users'
import type { UserAccount } from '../types/auth'
import type { Context } from '../types/context'
import type { SessionPlanning } from '../types/sessionType'
import { greeting, isPlanned, sessionsBetween } from '../utils/dashboard'
import { formatDay, formatTime } from '../utils/reservation'

/** Période couverte par les chiffres du planning (aujourd'hui compris). */
const WEEK_DAYS = 7
/** Nombre de prochaines séances affichées avec leur remplissage (une requête par séance). */
const NEXT_SESSIONS = 8

/** Les comptes chargés pour les chiffres ; `null` tant que la requête n'a pas répondu. */
interface Accounts {
  clients: UserAccount[]
  staff: UserAccount[]
}

// Tableau de bord admin (/admin) : admins uniquement.
// Vue d'ensemble du planning de la semaine, des comptes et du remplissage des prochaines séances.
const AdminDashboardPage = () => {
  const { user, sessions } = useOutletContext<Context>()
  const [now] = useState(() => new Date())
  const [accounts, setAccounts] = useState<Accounts | null>(null)
  const [accountsError, setAccountsError] = useState(false)
  // nombre d'inscrits par séance (id -> nombre) ; une séance absente = pas encore chargée
  const [booked, setBooked] = useState<Record<string, number>>({})

  useEffect(() => {
    let ignore = false
    Promise.all([getClients(), getUsers()])
      .then(([clients, staff]) => !ignore && setAccounts({ clients, staff }))
      .catch(() => !ignore && setAccountsError(true))
    return () => {
      ignore = true
    }
  }, [])

  const week = sessionsBetween(sessions, now, WEEK_DAYS)
  const weekPlanned = week.filter(isPlanned)
  const weekCanceled = week.filter((session) => session.status === 'CANCELED')
  const nextSessions = weekPlanned.slice(0, NEXT_SESSIONS)
  const totalCapacity = weekPlanned.reduce((sum, session) => sum + session.capacity, 0)

  // les ids changent seulement quand le planning (contexte) est rechargé
  const nextIds = nextSessions.map((session) => session.id).join(',')
  useEffect(() => {
    if (!nextIds) return
    let ignore = false
    for (const id of nextIds.split(',')) {
      getSessionParticipants(id)
        .then((participants) => !ignore && setBooked((booked) => ({ ...booked, [id]: participants.length })))
        .catch(() => {}) // la ligne garde « … » : le reste du tableau de bord reste utilisable
    }
    return () => {
      ignore = true
    }
  }, [nextIds])

  const loadedNext = nextSessions.filter((session) => booked[session.id] !== undefined)
  const nextBooked = loadedNext.reduce((sum, session) => sum + booked[session.id], 0)
  const nextCapacity = loadedNext.reduce((sum, session) => sum + session.capacity, 0)
  const fillRate = nextCapacity > 0 ? `${Math.round((nextBooked / nextCapacity) * 100)} %` : null
  const fullSessions = loadedNext.filter((session) => booked[session.id] >= session.capacity).length

  const students = accounts?.staff.filter((account) => account.role === 'student').length ?? 0
  const admins = accounts?.staff.filter((account) => account.role === 'admin').length ?? 0

  const columns: TableColumn<SessionPlanning>[] = [
    { key: 'activity', header: 'Activité', render: (session) => session.activity_name },
    {
      key: 'when',
      header: 'Quand',
      secondary: true,
      render: (session) => (
        <span className="first-letter:uppercase">
          {formatDay(session.start_datetime)}, {formatTime(session.start_datetime)}
        </span>
      ),
    },
    {
      key: 'booked',
      header: 'Inscrits',
      className: 'w-24 sm:w-32',
      render: (session) => {
        const count = booked[session.id]
        if (count === undefined) return '…'
        const full = count >= session.capacity
        return (
          <span className={full ? 'font-bold text-red-700' : undefined}>
            {count} / {session.capacity}
            {full && <span className="sr-only"> (complet)</span>}
          </span>
        )
      },
    },
    {
      key: 'manage',
      header: 'Action',
      className: 'w-28 sm:w-32',
      render: (session) => (
        <Button
          size="sm"
          variant="outline"
          to={`/admin/seances/${session.id}`}
          aria-label={`Gérer la séance ${session.activity_name} du ${formatDay(session.start_datetime)}`}
        >
          Gérer
        </Button>
      ),
    },
  ]

  return (
    <main className="flex flex-col gap-10 px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">Administration</span>
          <h1 className="m-0 text-4xl">Tableau de bord</h1>
          <p className="m-0">
            {greeting(now)} {user?.first_name}, voici les {WEEK_DAYS} prochains jours.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button size="sm" to="/admin/utilisateurs">
            Gérer les comptes
          </Button>
          <Button size="sm" variant="secondary" to="/planning/generate">
            Générer le planning
          </Button>
          <Button size="sm" variant="outline" to="/clients">
            Clients
          </Button>
        </div>
      </div>

      <section aria-label="Chiffres clés" className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <StatCard
          tone="teal"
          label="Remplissage"
          value={nextSessions.length === 0 ? '-' : fillRate}
          hint={
            nextSessions.length === 0
              ? 'Aucune séance à venir'
              : `${nextSessions.length} prochaines séances${fullSessions ? `, ${fullSessions} complète(s)` : ''}`
          }
        />
        <StatCard
          label="Séances à venir"
          value={weekPlanned.length}
          hint={`${totalCapacity} places sur ${WEEK_DAYS} jours`}
        />
        <StatCard
          label="Séances annulées"
          value={weekCanceled.length}
          hint={`Sur les ${WEEK_DAYS} prochains jours`}
        />
        <StatCard
          label="Clients"
          value={accountsError ? '-' : (accounts?.clients.length ?? null)}
          hint={accountsError ? 'Chargement impossible' : 'Comptes clients'}
        />
        <StatCard
          label="Personnel"
          value={accountsError ? '-' : (accounts?.staff.length ?? null)}
          hint={accountsError ? 'Chargement impossible' : `${students} étudiant(s), ${admins} admin(s)`}
        />
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="m-0 text-2xl">Prochaines séances</h2>
          <Button size="sm" variant="ghost" arrow to="/planning">
            Tout le planning
          </Button>
        </div>
        <Table
          columns={columns}
          rows={nextSessions}
          rowKey={(session) => session.id}
          caption="Prochaines séances et leur remplissage"
          emptyMessage={`Aucune séance prévue dans les ${WEEK_DAYS} prochains jours.`}
        />
      </section>
    </main>
  )
}

export default AdminDashboardPage
