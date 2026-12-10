import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import { Button, StatCard, Table, type TableColumn } from '../components/kineline'
import { getClients } from '../services/users'
import type { Context } from '../types/context'
import type { SessionPlanning } from '../types/sessionType'
import { SESSION_STATUS_LABELS, greeting, isPlanned, sessionsBetween, sessionsOfDay } from '../utils/dashboard'
import { formatDay, formatTime } from '../utils/reservation'

const hours = (session: SessionPlanning) => `${formatTime(session.start_datetime)} - ${formatTime(session.end_datetime)}`

const TODAY_COLUMNS: TableColumn<SessionPlanning>[] = [
  { key: 'activity', header: 'Activité', render: (session) => session.activity_name },
  { key: 'hours', header: 'Horaire', render: hours },
  { key: 'capacity', header: 'Places', secondary: true, render: (session) => session.capacity },
  { key: 'status', header: 'Statut', secondary: true, render: (session) => SESSION_STATUS_LABELS[session.status] ?? session.status },
]

const UPCOMING_COLUMNS: TableColumn<SessionPlanning>[] = [
  { key: 'activity', header: 'Activité', render: (session) => session.activity_name },
  { key: 'day', header: 'Jour', render: (session) => formatDay(session.start_datetime) },
  { key: 'hours', header: 'Horaire', secondary: true, render: hours },
  { key: 'capacity', header: 'Places', secondary: true, render: (session) => session.capacity },
]

/** Nombre de jours affichés dans « Cette semaine » (aujourd'hui compris). */
const WEEK_DAYS = 7

// Tableau de bord étudiant (/etudiant) : étudiants et admins.
// Le planning vient du contexte (déjà chargé par App), le nombre de clients de GET /api/clients.
const StudentSpacePage = () => {
  const { user, sessions } = useOutletContext<Context>()
  const [clientCount, setClientCount] = useState<number | null>(null)
  const [clientError, setClientError] = useState(false)
  // l'heure est figée au premier affichage : le tableau de bord ne bouge pas pendant qu'on le lit
  const [now] = useState(() => new Date())

  useEffect(() => {
    let ignore = false
    getClients()
      .then((clients) => !ignore && setClientCount(clients.length))
      .catch(() => !ignore && setClientError(true))
    return () => {
      ignore = true
    }
  }, [])

  const today = sessionsOfDay(sessions, now)
  const todayPlanned = today.filter(isPlanned)
  const nextToday = todayPlanned.find((session) => new Date(session.start_datetime) >= now)
  const week = sessionsBetween(sessions, now, WEEK_DAYS).filter(isPlanned)
  // « Prochains jours » : la semaine sans aujourd'hui (déjà dans son propre tableau)
  const comingDays = week.filter((session) => !today.includes(session))

  return (
    <main className="flex flex-col gap-10 px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">Espace étudiant</span>
          <h1 className="m-0 text-4xl">
            {greeting(now)} {user?.first_name}
          </h1>
          <p className="m-0 first-letter:uppercase">{formatDay(now)}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button size="sm" variant="secondary" to="/clients">
            Clients
          </Button>
          <Button size="sm" variant="outline" to="/planning">
            Planning
          </Button>
        </div>
      </div>

      <section aria-label="Chiffres clés" className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <StatCard
          tone="teal"
          label="Prochaine séance"
          value={nextToday ? formatTime(nextToday.start_datetime) : '-'}
          hint={nextToday ? nextToday.activity_name : "Plus de séance aujourd'hui"}
        />
        <StatCard
          label="Séances aujourd'hui"
          value={todayPlanned.length}
          hint={today.length > todayPlanned.length ? `${today.length - todayPlanned.length} annulée(s) ou terminée(s)` : undefined}
        />
        <StatCard label="Cette semaine" value={week.length} hint={`Séances sur ${WEEK_DAYS} jours`} />
        <StatCard
          label="Clients"
          value={clientError ? '-' : clientCount}
          hint={clientError ? 'Chargement impossible' : 'Inscrits chez Kineline'}
        />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="m-0 text-2xl">Aujourd'hui</h2>
        <Table
          columns={TODAY_COLUMNS}
          rows={today}
          rowKey={(session) => session.id}
          caption="Séances d'aujourd'hui"
          emptyMessage="Aucune séance aujourd'hui."
        />
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="m-0 text-2xl">Prochains jours</h2>
          <Button size="sm" variant="ghost" arrow to="/planning">
            Voir tout
          </Button>
        </div>
        <Table
          columns={UPCOMING_COLUMNS}
          rows={comingDays}
          rowKey={(session) => session.id}
          caption="Séances des prochains jours"
          emptyMessage="Aucune séance prévue dans les prochains jours."
        />
      </section>
    </main>
  )
}

export default StudentSpacePage
