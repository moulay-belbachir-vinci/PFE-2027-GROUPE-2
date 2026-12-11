import { useEffect, useState } from 'react'

import ActivityCard from './ActivityCard'
import { Button } from './kineline'
import { getActivityFormulas } from '../services/formulas'
import type { Formula } from '../types/formula'
import type { ActivitySchedule } from '../types/scheduleType'
import { MOMENTS, scheduleByDay, type Moment } from '../utils/activityCatalog'

interface Props {
  activities: readonly ActivitySchedule[]
}

/**
 * La page Activités côté visiteurs et clients : un catalogue de cartes (une par cours),
 * avec le filtre « Quand êtes-vous libre ? » qui ne garde que les cours et les horaires du moment choisi.
 */
const ActivityCatalog = ({ activities }: Props) => {
  const [moment, setMoment] = useState<Moment>('all')
  // formules par activité, pour le prix « dès … » ; une activité absente = pas encore chargée
  const [formulas, setFormulas] = useState<Record<string, Formula[]>>({})

  const ids = activities.map((a) => a.activity_id).join(',')
  useEffect(() => {
    if (!ids) return
    let cancelled = false
    // une requête par activité ; si une échoue, sa carte s'affiche simplement sans prix
    Promise.all(
      ids.split(',').map((id) =>
        getActivityFormulas(id)
          .then((list) => [id, list] as const)
          .catch(() => [id, []] as const),
      ),
    ).then((entries) => {
      if (!cancelled) setFormulas(Object.fromEntries(entries))
    })
    return () => {
      cancelled = true
    }
  }, [ids])

  const cards = activities
    .map((activity) => ({ activity, days: scheduleByDay(activity.schedules, moment) }))
    // avec un filtre, un cours sans créneau à ce moment-là disparaît
    .filter((card) => moment === 'all' || card.days.length > 0)

  return (
    <div className="bg-kl-grey-100 pb-20">
      <section className="bg-kl-sand px-6 pt-18 pb-14">
        <div className="mx-auto flex max-w-295 flex-col gap-3.5">
          <span className="text-[13px] font-bold tracking-[0.12em] text-kl-teal uppercase">
            Aqualine · {activities.length} cours collectifs
          </span>
          <h1 className="m-0 text-5xl text-kl-teal sm:text-6xl">
            Trouvez <span className="text-outline [--outline:var(--color-kl-teal)]">votre</span> cours
          </h1>
          <p className="m-0 max-w-160 text-[17px] text-kl-grey-900/80">
            Toutes les séances durent 45 minutes, dans un bassin chauffé à 30 °C. Dites-nous quand vous êtes libre, on
            vous montre ce qui vous convient.
          </p>
        </div>
      </section>

      <section className="px-6 pt-8 pb-2">
        <div className="mx-auto flex max-w-295 flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label="Quand êtes-vous libre ?" className="flex flex-wrap items-center gap-2.5">
            <span className="mr-1.5 text-[13px] font-bold tracking-wide text-kl-grey-900 uppercase">
              Quand êtes-vous libre ?
            </span>
            {MOMENTS.map((m) => (
              <button
                key={m.value}
                type="button"
                aria-pressed={moment === m.value}
                onClick={() => setMoment(m.value)}
                className={`min-h-11 cursor-pointer border-2 border-kl-teal px-4.5 py-2.5 text-sm font-bold uppercase ${
                  moment === m.value ? 'bg-kl-teal text-white' : 'bg-white text-kl-teal hover:bg-kl-teal/10'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <span className="text-sm text-kl-grey-900/80" aria-live="polite">
            {cards.length} cours {cards.length > 1 ? 'correspondent' : 'correspond'}
          </span>
        </div>
      </section>

      <section className="px-6 py-6">
        {cards.length === 0 ? (
          <p className="mx-auto mt-6 max-w-295 text-kl-grey-900">
            {activities.length === 0 ? 'Aucune activité disponible.' : "Aucun cours sur ce moment pour l'instant."}
          </p>
        ) : (
          <div className="mx-auto grid max-w-295 grid-cols-[repeat(auto-fill,minmax(320px,1fr))] items-start gap-7">
            {cards.map(({ activity, days }) => (
              <ActivityCard
                key={activity.activity_id}
                name={activity.activity_name}
                days={days}
                formulas={formulas[activity.activity_id]}
              />
            ))}
          </div>
        )}
      </section>

      <section className="px-6 pt-8">
        <div className="mx-auto flex max-w-295 flex-wrap items-center justify-between gap-6 bg-kl-teal p-10 text-white">
          <div className="flex max-w-160 flex-col gap-1.5">
            <h2 className="m-0 text-2xl text-white sm:text-3xl">Vous hésitez entre deux cours ?</h2>
            <p className="m-0 text-white/85">Le planning montre toutes les séances de la semaine avec les places restantes.</p>
          </div>
          <Button to="/planning" arrow>
            Voir le planning
          </Button>
        </div>
      </section>
    </div>
  )
}

export default ActivityCatalog
