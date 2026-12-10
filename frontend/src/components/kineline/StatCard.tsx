import type { ReactNode } from 'react'
import { cn } from './cn'

export interface StatCardProps {
  /** Ce que mesure le chiffre (ex. « Séances aujourd'hui ») */
  label: string
  /** Le chiffre lui-même ; `null` = pas encore chargé (affiche « … ») */
  value: number | string | null
  /** Petit texte sous le chiffre (ex. « dont 2 annulées ») */
  hint?: ReactNode
  /** `teal` = la carte mise en avant (une seule par rangée), `light` = les autres */
  tone?: 'teal' | 'light'
  className?: string
}

/**
 * Carte de chiffre clé pour un tableau de bord : intitulé en petites majuscules, grand chiffre, indication.
 * À poser dans une grille : `grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4`.
 */
export function StatCard({ label, value, hint, tone = 'light', className }: StatCardProps) {
  const dark = tone === 'teal'
  return (
    <div
      className={cn(
        'flex flex-col gap-1 border-l-6 px-5 py-4',
        dark ? 'border-kl-lime bg-kl-teal text-white/85' : 'border-kl-teal bg-kl-grey-100',
        className,
      )}
    >
      <span className={cn('text-[13px] font-bold tracking-wide uppercase', dark ? 'text-kl-lime' : 'text-kl-teal')}>
        {label}
      </span>
      <span className={cn('text-4xl leading-tight font-black', dark ? 'text-white' : 'text-kl-grey-900')}>
        {value ?? '…'}
      </span>
      {hint && <span className="text-sm">{hint}</span>}
    </div>
  )
}
