import { useEffect, useId, useRef, type ReactNode } from 'react'
import { cn } from './cn'

export interface ModalProps {
  /** Affiche ou cache la popup */
  open: boolean
  /** Appelé quand l'utilisateur veut fermer : croix, touche Échap ou clic à côté de la popup */
  onClose: () => void
  /** Titre affiché en haut, lu par les lecteurs d'écran comme nom de la popup */
  title: string
  /** Petit texte sous le titre (optionnel) */
  description?: ReactNode
  children: ReactNode
  className?: string
}

/**
 * Popup (fenêtre modale) Kineline : fond assombri, panneau blanc liseré lime, croix de fermeture.
 * Rien n'est affiché tant que `open` est faux. Pendant qu'elle est ouverte, la page ne défile plus
 * et le focus est mis dans la popup, puis rendu à l'élément d'origine à la fermeture.
 */
export function Modal({ open, onClose, title, description, children, className }: ModalProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  // onClose change à chaque rendu du parent : on garde la dernière version sans relancer l'effet
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-kl-grey-900/60 p-4"
      // mousedown (et pas click) : sélectionner du texte dans la popup puis relâcher à côté ne la ferme pas
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'relative max-h-[90vh] w-full max-w-2xl overflow-y-auto border-t-6 border-kl-lime bg-white p-8 shadow-xl outline-none',
          className,
        )}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-4 right-4 cursor-pointer border-0 bg-transparent p-1 text-2xl leading-none text-kl-teal hover:text-kl-grey-900"
        >
          ×
        </button>
        <h2 id={titleId} className="m-0 pr-8 text-3xl">
          {title}
        </h2>
        {description && <p className="mt-2 mb-0">{description}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  )
}
