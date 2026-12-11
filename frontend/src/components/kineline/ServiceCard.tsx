import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from './cn'

type CardTone = 'teal' | 'lime' | 'light'

interface ServiceCardProps {
  title: string
  /** Courte description (ex. « générale, sportive, post-opératoire ») */
  children?: ReactNode
  /** Petit pictogramme ou image au-dessus du titre */
  icon?: ReactNode
  /** Bouton ou lien en bas de la carte */
  action?: ReactNode
  /** `teal` = carte sombre, `lime` = carte mise en avant, `light` = carte claire */
  tone?: CardTone
  /**
   * Photo de fond (ex. « /images/kineline/service-aqualine.jpg ») : elle occupe le haut de la carte
   * et se fond dans la couleur de la carte vers le bas, comme les blocs de kineline.be.
   */
  image?: string
  /**
   * Rend la carte ENTIÈRE cliquable (lien react-router) : elle affiche alors « » Découvrir »
   * (ou `linkLabel`) à la place de `action`. Ne pas combiner avec `action`.
   */
  to?: string
  /** Texte du faux bouton en bas d'une carte cliquable */
  linkLabel?: string
}

const tones: Record<CardTone, { card: string; title: string; text: string; icon: string; fade: string }> = {
  teal: {
    card: 'bg-kl-teal hover:border-kl-lime',
    title: 'text-white',
    text: 'text-white/85',
    icon: 'text-kl-lime',
    fade: 'from-kl-teal via-kl-teal/80',
  },
  lime: {
    card: 'bg-kl-lime hover:border-kl-teal',
    title: 'text-kl-teal',
    text: 'text-kl-teal',
    icon: 'text-kl-teal',
    fade: 'from-kl-lime via-kl-lime/80',
  },
  light: {
    card: 'bg-kl-sand hover:border-kl-lime',
    title: 'text-kl-teal',
    text: 'text-kl-grey-500',
    icon: 'text-kl-teal',
    fade: 'from-kl-sand via-kl-sand/80',
  },
}

export function ServiceCard({
  title,
  children,
  icon,
  action,
  tone = 'teal',
  image,
  to,
  linkLabel = 'Découvrir',
}: ServiceCardProps) {
  const t = tones[tone]
  const classes = cn(
    'group/card relative flex flex-col gap-2 overflow-hidden border-b-4 border-transparent px-6 py-10 no-underline transition-all duration-200 hover:-translate-y-1',
    image && 'min-h-90 justify-end',
    t.card,
  )

  const content = (
    <>
      {image && (
        <>
          <img src={image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          {/* dégradé vers la couleur de la carte pour que le texte reste lisible */}
          <div aria-hidden="true" className={cn('absolute inset-0 bg-linear-to-t to-transparent', t.fade)} />
        </>
      )}
      {icon && <div className={cn('relative mb-2', t.icon)}>{icon}</div>}
      <h3 className={cn('relative text-xl leading-[1.15] font-bold tracking-[1px]', t.title)}>{title}</h3>
      {children && <div className={cn('relative text-sm leading-[1.7] font-light', t.text)}>{children}</div>}
      {to ? (
        // même rendu qu'un Button ghost + flèche, mais c'est toute la carte qui est le lien
        <div className={cn('relative pt-4', !image && 'mt-auto')}>
          <span
            className={cn(
              'inline-flex items-center gap-2 px-[0.6em] py-2 text-[13px] leading-tight font-bold tracking-wide uppercase transition-all duration-200',
              'shadow-[inset_0_0_0_0_var(--color-kl-lime)] group-hover/card:shadow-[inset_20em_0_0_0_var(--color-kl-lime)] group-hover/card:text-kl-teal',
              t.title,
            )}
          >
            <span aria-hidden="true" className="font-extrabold transition-transform duration-200 group-hover/card:translate-x-[3px]">
              »
            </span>
            {linkLabel}
          </span>
        </div>
      ) : (
        action && <div className={cn('relative pt-4', !image && 'mt-auto')}>{action}</div>
      )}
    </>
  )

  return to ? (
    <Link to={to} className={classes}>
      {content}
    </Link>
  ) : (
    <article className={classes}>{content}</article>
  )
}
