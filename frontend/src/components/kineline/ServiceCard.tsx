import type { ReactNode } from 'react'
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
}

const tones: Record<CardTone, { card: string; title: string; text: string; icon: string }> = {
  teal: { card: 'bg-kl-teal hover:border-kl-lime', title: 'text-white', text: 'text-white/85', icon: 'text-kl-lime' },
  lime: { card: 'bg-kl-lime hover:border-kl-teal', title: 'text-kl-teal', text: 'text-kl-teal', icon: 'text-kl-teal' },
  light: { card: 'bg-kl-sand hover:border-kl-lime', title: 'text-kl-teal', text: 'text-kl-grey-500', icon: 'text-kl-teal' },
}

export function ServiceCard({ title, children, icon, action, tone = 'teal' }: ServiceCardProps) {
  const t = tones[tone]

  return (
    <article
      className={cn(
        'flex flex-col gap-2 border-b-4 border-transparent px-6 py-10 transition-all duration-200 hover:-translate-y-1',
        t.card,
      )}
    >
      {icon && <div className={cn('mb-2', t.icon)}>{icon}</div>}
      <h3 className={cn('text-xl leading-[1.15] font-bold tracking-[1px]', t.title)}>{title}</h3>
      {children && <div className={cn('text-sm leading-[1.7] font-light', t.text)}>{children}</div>}
      {action && <div className="mt-auto pt-4">{action}</div>}
    </article>
  )
}
