import type { ReactNode } from 'react'
import { cn } from './cn'

interface SectionHeadingProps {
  /** Grand mot en contour au-dessus du titre (ex. « FULLSERVICE », « UPTODATE ») */
  display?: string
  /** Petit texte au-dessus du titre (ex. « Localisation ») */
  eyebrow?: string
  title: ReactNode
  /** Paragraphe d'introduction sous le titre */
  children?: ReactNode
  align?: 'left' | 'center'
  /** `light` = sur fond clair, `dark` = sur fond teal */
  tone?: 'light' | 'dark'
  /** Niveau de titre HTML (h1 pour le titre de page, h2 par défaut) */
  as?: 'h1' | 'h2' | 'h3'
}

export function SectionHeading({
  display,
  eyebrow,
  title,
  children,
  align = 'center',
  tone = 'light',
  as: Tag = 'h2',
}: SectionHeadingProps) {
  const dark = tone === 'dark'

  return (
    <div
      className={cn(
        'flex max-w-215 flex-col gap-4',
        align === 'center' ? 'mx-auto items-center text-center' : 'items-start text-left',
      )}
    >
      {display && (
        // Mot géant en contour, signature visuelle du site
        <span
          aria-hidden="true"
          className={cn(
            'text-outline -mb-2 text-[clamp(56px,12vw,150px)] leading-[0.9] font-extrabold tracking-wide uppercase select-none',
            dark ? '[--outline:var(--color-kl-lime-strong)]' : '[--outline:var(--color-kl-teal)]',
          )}
        >
          {display}
        </span>
      )}
      {eyebrow && (
        <span className={cn('text-sm font-bold tracking-[0.12em] uppercase', dark ? 'text-kl-lime-strong' : 'text-kl-teal')}>
          {eyebrow}
        </span>
      )}
      <Tag className={cn('text-[clamp(26px,4vw,42px)] leading-[1.15] font-bold', dark ? 'text-white' : 'text-kl-teal')}>
        {title}
      </Tag>
      {children && <div className={cn('text-[17px] leading-[1.7]', dark ? 'text-white/85' : 'text-kl-grey-500')}>{children}</div>}
    </div>
  )
}

/** Met un mot en valeur avec le soulignement lime (à utiliser dans `title`) */
export function Highlight({ children }: { children: ReactNode }) {
  return (
    <span className="relative whitespace-nowrap after:absolute after:inset-x-0 after:-bottom-[0.08em] after:h-[0.14em] after:bg-kl-lime-strong">
      {children}
    </span>
  )
}
