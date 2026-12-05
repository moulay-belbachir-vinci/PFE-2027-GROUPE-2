import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from './cn'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost'
export type ButtonSize = 'sm' | 'md' | 'lg'

interface CommonProps {
  /**
   * - `primary`   : fond lime, texte teal (CTA principal, ex. « Nos services »)
   * - `secondary` : fond teal, texte blanc
   * - `outline`   : contour teal, fond transparent
   * - `ghost`     : texte seul avec flèche (ex. « Découvrir »), pour fonds sombres ou clairs
   */
  variant?: ButtonVariant
  size?: ButtonSize
  /** Ajoute une flèche » à gauche du texte, comme sur kineline.be */
  arrow?: boolean
  /** Inverse les couleurs pour un fond sombre (outline et ghost) */
  onDark?: boolean
  fullWidth?: boolean
  children: ReactNode
  className?: string
}

// Trois façons d'utiliser le bouton :
//   <Button onClick={...}>       → <button>
//   <Button href="https://...">  → <a> (lien externe)
//   <Button to="/contact">       → <Link> de react-router (navigation interne)
type AsButton = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof CommonProps> & { href?: never; to?: never }
type AsAnchor = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof CommonProps> & { href: string; to?: never }
type AsLink = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof CommonProps | 'href'> & { to: string; href?: never }

export type ButtonProps = AsButton | AsAnchor | AsLink

// Classes communes : angles droits, majuscules, gras
const base =
  'group inline-flex items-center justify-center gap-2 border-2 font-sans font-bold leading-tight uppercase tracking-wide no-underline cursor-pointer transition-all duration-200 disabled:opacity-45 disabled:cursor-not-allowed disabled:pointer-events-none'

const sizes: Record<ButtonSize, string> = {
  sm: 'text-[13px] px-4 py-2',
  md: 'text-base px-6 py-3',
  lg: 'text-xl px-7 py-3.5',
}

// [clair, sombre] : la deuxième valeur s'applique quand onDark = true
// Chaque variante fixe sa couleur de bordure : deux classes border-* sur un même
// élément entrent en conflit (Tailwind ne garantit pas laquelle gagne).
const variants: Record<ButtonVariant, [string, string]> = {
  primary: [
    'border-transparent bg-kl-lime text-kl-teal hover:bg-kl-teal hover:text-kl-lime',
    'border-transparent bg-kl-lime text-kl-teal hover:bg-white hover:text-kl-teal',
  ],
  secondary: [
    'border-transparent bg-kl-teal text-white hover:bg-kl-teal-dark hover:text-kl-lime',
    'border-transparent bg-kl-teal text-white hover:bg-kl-teal-dark hover:text-kl-lime',
  ],
  outline: [
    'bg-transparent border-kl-teal text-kl-teal hover:bg-kl-teal hover:text-white',
    'bg-transparent border-white text-white hover:bg-white hover:text-kl-teal',
  ],
  // L'ombre intérieure se « remplit » de lime au survol (effet « Découvrir » du site)
  ghost: [
    'border-transparent bg-transparent px-[0.6em] text-kl-teal shadow-[inset_0_0_0_0_var(--color-kl-lime)] hover:shadow-[inset_20em_0_0_0_var(--color-kl-lime)]',
    'border-transparent bg-transparent px-[0.6em] text-white shadow-[inset_0_0_0_0_var(--color-kl-lime)] hover:shadow-[inset_20em_0_0_0_var(--color-kl-lime)] hover:text-kl-teal',
  ],
}

export function Button(props: ButtonProps) {
  const {
    variant = 'primary',
    size = 'md',
    arrow = false,
    onDark = false,
    fullWidth = false,
    children,
    className,
    ...rest
  } = props

  const classes = cn(base, sizes[size], variants[variant][onDark ? 1 : 0], fullWidth && 'w-full', className)

  const content = (
    <>
      {arrow && (
        <span className="font-extrabold transition-transform duration-200 group-hover:translate-x-[3px]" aria-hidden="true">
          »
        </span>
      )}
      <span>{children}</span>
    </>
  )

  if ('to' in rest && rest.to !== undefined) {
    const { to, ...linkProps } = rest as AsLink
    return (
      <Link to={to} className={classes} {...linkProps}>
        {content}
      </Link>
    )
  }

  if ('href' in rest && rest.href !== undefined) {
    return (
      <a className={classes} {...(rest as AnchorHTMLAttributes<HTMLAnchorElement>)}>
        {content}
      </a>
    )
  }

  const { type = 'button', ...buttonProps } = rest as ButtonHTMLAttributes<HTMLButtonElement>
  return (
    <button type={type} className={classes} {...buttonProps}>
      {content}
    </button>
  )
}
