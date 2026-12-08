import type { ReactNode } from 'react'
import { cn } from './cn'

interface FeatureBlockProps {
  /** Photo carrée à côté du texte */
  image: string
  /** Description de la photo pour les lecteurs d'écran ("" si décorative) */
  imageAlt?: string
  /** Mot géant en contour lime au-dessus du titre (ex. « Podologie ») */
  display?: string
  /** Grand titre blanc (ex. « Pieds comme moteurs ») */
  title: ReactNode
  /** Paragraphe sous le titre */
  children?: ReactNode
  /** Lien ou bouton sous le texte, ex. <Button variant="ghost" onDark arrow to="…">Découvrir</Button> */
  action?: ReactNode
  /** Met la photo à droite (par défaut à gauche) : alternez d'un bloc à l'autre */
  reverse?: boolean
}

/**
 * Bloc « photo + texte » des sections sombres de kineline.be (offre Aqualine, podologie…).
 * À poser sur un fond teal : plusieurs blocs l'un sous l'autre, en alternant `reverse`.
 */
export function FeatureBlock({ image, imageAlt = '', display, title, children, action, reverse = false }: FeatureBlockProps) {
  return (
    <article className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
      <img
        src={image}
        alt={imageAlt}
        loading="lazy"
        className={cn('aspect-square w-full object-cover', reverse && 'lg:order-2')}
      />
      {/* @container : la taille du mot en contour suit la largeur de la colonne (« Aquafitness » ne déborde pas) */}
      <div className="@container flex min-w-0 flex-col items-start gap-5">
        {display && (
          <span
            aria-hidden="true"
            className="text-outline max-w-full text-[clamp(32px,11cqi,84px)] leading-[0.9] font-extrabold tracking-wide break-words uppercase select-none [--outline:var(--color-kl-lime)]"
          >
            {display}
          </span>
        )}
        <h3 className="text-[clamp(36px,5.5vw,68px)] leading-[1.05] font-extrabold text-white">{title}</h3>
        {children && <div className="text-[15px] leading-[1.8] text-white/85">{children}</div>}
        {action}
      </div>
    </article>
  )
}
