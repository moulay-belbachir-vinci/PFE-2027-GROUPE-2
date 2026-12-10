import { Button } from './kineline'
import type { Formula } from '../types/formula'
import type { DaySlots } from '../utils/activityCatalog'
import { INTENSITY_LABELS, activityInfo, cheapestFormula, formatPrice } from '../utils/activityCatalog'

interface Props {
  name: string
  /** Les horaires à afficher (déjà filtrés selon « Quand êtes-vous libre ? ») */
  days: readonly DaySlots[]
  /** Les formules de l'activité ; `undefined` = pas encore chargées */
  formulas?: readonly Formula[]
}

/**
 * Carte d'un cours pour les visiteurs et les clients (page Activités) :
 * photo + public, nom, accroche, intensité, horaires par jour, prix d'appel et bouton « Réserver ».
 */
const ActivityCard = ({ name, days, formulas }: Props) => {
  const info = activityInfo(name)
  const cheapest = formulas ? cheapestFormula(formulas) : null

  return (
    <article className="flex flex-col bg-white">
      <div className="relative">
        {info.image ? (
          <img src={info.image} alt={info.imageAlt ?? ''} className="block aspect-[16/11] w-full object-cover" />
        ) : (
          // pas de photo pour ce cours : un bloc teal avec son nom
          <div className="flex aspect-[16/11] w-full items-center justify-center bg-kl-teal-dark text-sm font-bold tracking-wide text-kl-lime uppercase">
            {name}
          </div>
        )}
        {info.audience && (
          <span className="absolute top-4 left-4 bg-kl-lime px-2.5 py-1 text-xs font-bold text-kl-teal uppercase">
            {info.audience}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-4 p-6">
        <h2 className="m-0 text-3xl text-kl-teal">{name}</h2>
        <p className="m-0 text-[15px]">{info.text}</p>

        {info.intensity && (
          <div className="flex items-center gap-2.5 text-[13px] font-semibold text-kl-grey-900">
            Intensité
            <span aria-hidden="true" className="flex gap-1">
              {[1, 2, 3].map((level) => (
                <span key={level} className={`h-2 w-5.5 ${level <= info.intensity! ? 'bg-kl-teal' : 'bg-kl-grey-200'}`} />
              ))}
            </span>
            <span>{INTENSITY_LABELS[info.intensity]}</span>
          </div>
        )}

        {/* la liste des horaires du prototype A : le jour à gauche, les heures de début à droite */}
        <div>
          <h3 className="m-0 border-b-2 border-kl-teal pb-2 text-lg text-kl-teal">Horaires</h3>
          {days.length === 0 ? (
            <p className="m-0 py-2 text-sm">Aucun horaire pour l'instant.</p>
          ) : (
            <dl className="m-0">
              {days.map((d) => (
                <div key={d.day} className="flex justify-between gap-3 border-b border-kl-grey-200 py-2">
                  <dt className="font-semibold text-kl-grey-900">{d.day}</dt>
                  <dd className="m-0 text-right">{d.times.join(' · ')}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-kl-grey-200 pt-4">
          {cheapest ? (
            <span className="text-sm">
              dès <strong className="text-[22px] text-kl-grey-900">{formatPrice(cheapest.price_cents)}</strong> /{' '}
              {cheapest.session_count} séances
            </span>
          ) : (
            <span />
          )}
          <Button size="sm" variant="secondary" to="/planning">
            Réserver
          </Button>
        </div>
      </div>
    </article>
  )
}

export default ActivityCard
