import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from './cn'

export interface ProfileMenuItem {
  label: string
  to: string
}

interface ProfileMenuProps {
  /** Nom affiché (ex. « Jane Doe ») : ses initiales forment la pastille du bouton */
  name: string
  /** Petite ligne sous le nom dans le menu (ex. le rôle ou l'email) */
  subtitle?: ReactNode
  /** Si donné, le haut du menu (nom + sous-titre) devient un lien vers cette page (ex. « /profil ») */
  profileTo?: string
  /** Liens du menu (ex. « Mes séances », « Mon espace ») */
  items: ProfileMenuItem[]
  /** Ajoute « Déconnexion » en bas du menu */
  onLogout?: () => void
}

/** « Jane Doe » -> « JD » (2 lettres max, en majuscules) */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')
}

/**
 * Bouton profil du header (pastille avec les initiales) qui ouvre un menu :
 * nom, liens de l'utilisateur, déconnexion. Se ferme au clic dehors, sur Échap
 * ou en choisissant un lien. Sur mobile (dans le burger), le menu s'ouvre sous le bouton.
 */
export function ProfileMenu({ name, subtitle, profileTo, items, onLogout }: ProfileMenuProps) {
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

  const close = () => setOpen(false)

  const header = (
    <>
      <p className="m-0 font-bold text-white group-hover/profile:text-kl-lime">{name}</p>
      {subtitle && <p className="m-0 text-xs font-semibold tracking-[0.06em] text-kl-lime uppercase">{subtitle}</p>}
    </>
  )

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        className="group flex cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 font-sans"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Menu du profil de ${name}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span
          aria-hidden="true"
          className="flex size-10 items-center justify-center bg-kl-teal text-sm font-extrabold tracking-wide text-kl-lime transition-colors group-hover:bg-kl-teal-dark"
        >
          {initials(name)}
        </span>
        <span aria-hidden="true" className="text-[13px] font-bold text-kl-teal uppercase lg:hidden xl:inline">
          {name}
        </span>
        <span aria-hidden="true" className={cn('text-[10px] text-kl-teal transition-transform', open && 'rotate-180')}>
          ▾
        </span>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={`Profil de ${name}`}
          className={cn(
            'z-50 mt-3 flex min-w-64 flex-col border-t-3 border-kl-lime bg-kl-teal py-2 text-white shadow-lg',
            'lg:absolute lg:top-full lg:right-0',
          )}
        >
          {profileTo ? (
            // le nom est cliquable : il mène à la page du profil (même rendu, survol comme les liens)
            <Link
              to={profileTo}
              role="menuitem"
              aria-label={`Mon profil : ${name}`}
              onClick={close}
              className="group/profile -mt-2 border-b border-white/12 px-5 pt-4 pb-3 no-underline hover:bg-kl-teal-dark"
            >
              {header}
            </Link>
          ) : (
            <div className="border-b border-white/12 px-5 pt-2 pb-3">{header}</div>
          )}

          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              role="menuitem"
              onClick={close}
              className="px-5 py-2 text-[13px] font-semibold text-white uppercase no-underline hover:bg-kl-teal-dark hover:text-kl-lime"
            >
              {item.label}
            </Link>
          ))}

          {onLogout && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close()
                onLogout()
              }}
              className="mt-1 cursor-pointer border-0 border-t border-white/12 bg-transparent px-5 pt-3 pb-2 text-left font-sans text-[13px] font-semibold text-white/70 uppercase hover:text-kl-lime"
            >
              Déconnexion
            </button>
          )}
        </div>
      )}
    </div>
  )
}
