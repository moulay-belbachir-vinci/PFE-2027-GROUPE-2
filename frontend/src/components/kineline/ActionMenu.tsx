import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { cn } from './cn'

export interface ActionMenuItem {
  label: string
  /** Lien (ex. la popup de modification) ; sinon `onSelect` */
  to?: string
  onSelect?: () => void
  /** Action destructrice (ex. « Supprimer ») : en rouge */
  danger?: boolean
}

export interface ActionMenuProps {
  /** Nom accessible du bouton « ⋮ » (ex. « Actions du créneau du lundi 18:30 ») */
  label: string
  items: readonly ActionMenuItem[]
  className?: string
}

/**
 * Bouton « ⋮ » qui ouvre un petit menu d'actions (style du menu profil : fond teal, filet lime).
 * Se ferme au clic dehors, sur Échap ou en choisissant une action.
 */
export function ActionMenu({ label, items, className }: ActionMenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const itemClass = (danger?: boolean) =>
    cn(
      'cursor-pointer border-0 bg-transparent px-4 py-2 text-left font-sans text-[13px] font-semibold uppercase no-underline hover:bg-kl-teal-dark',
      danger ? 'text-[#ffb4a8] hover:text-[#ffb4a8]' : 'text-white hover:text-kl-lime',
    )

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className="flex size-7 cursor-pointer items-center justify-center border-0 bg-transparent p-0 font-sans text-lg leading-none font-bold text-kl-teal hover:bg-kl-teal/10"
      >
        ⋮
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          className="absolute top-full right-0 z-30 mt-1 flex min-w-40 flex-col border-t-3 border-kl-lime bg-kl-teal py-1 shadow-lg"
        >
          {items.map((item) =>
            item.to ? (
              <Link key={item.label} to={item.to} role="menuitem" onClick={() => setOpen(false)} className={itemClass(item.danger)}>
                {item.label}
              </Link>
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  item.onSelect?.()
                }}
                className={itemClass(item.danger)}
              >
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}
