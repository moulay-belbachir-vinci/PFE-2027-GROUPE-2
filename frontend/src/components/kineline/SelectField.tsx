import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from './cn'

export interface SelectOption {
  value: string
  label: string
}

export interface SelectFieldProps {
  /** Intitulé affiché au-dessus du champ (en majuscules, comme TextField) */
  label: string
  /** Les choix proposés, dans l'ordre */
  options: readonly SelectOption[]
  /** Valeur choisie (mode contrôlé : le parent la garde dans son state) */
  value?: string
  /** Valeur de départ (mode non contrôlé : le composant la garde lui-même) */
  defaultValue?: string
  /** Appelé avec la nouvelle valeur quand l'utilisateur choisit une autre option */
  onChange?: (value: string) => void
  /** Message d'erreur sous le champ ; met aussi la bordure en rouge */
  error?: string
  /** Cache l'intitulé à l'écran mais le garde pour les lecteurs d'écran (ex. dans un tableau) */
  hideLabel?: boolean
  /** Version plus petite, pour une ligne de tableau */
  compact?: boolean
  disabled?: boolean
  /** Nom du champ dans un <form> (envoyé via un <input type="hidden">) */
  name?: string
  id?: string
  /** Classes du bloc complet (intitulé + champ + erreur) */
  className?: string
}

/**
 * Liste déroulante Kineline : champ comme TextField (bordure teal, focus lime) et liste
 * comme les sous-menus du Header (bloc teal, liseré lime). Pas de <select> natif : la liste
 * du navigateur ne se stylise pas.
 *
 * Accessible au clavier (modèle WAI-ARIA « select-only combobox ») :
 * Entrée / Espace / flèches ouvrent, flèches / Début / Fin déplacent, Entrée / Espace choisissent,
 * Échap ferme. Le focus reste sur le champ ; `aria-activedescendant` indique l'option en surbrillance.
 */
export function SelectField({
  label,
  options,
  value,
  defaultValue,
  onChange,
  error,
  hideLabel = false,
  compact = false,
  disabled = false,
  name,
  id,
  className,
}: SelectFieldProps) {
  const generatedId = useId()
  const baseId = id ?? generatedId
  const labelId = `${baseId}-label`
  const listboxId = `${baseId}-listbox`
  const errorId = `${baseId}-error`
  const optionId = (index: number) => `${baseId}-option-${index}`

  // contrôlé (value donné) ou non contrôlé (state interne), comme un <select> natif
  const [internalValue, setInternalValue] = useState(defaultValue ?? options[0]?.value ?? '')
  const selectedValue = value ?? internalValue
  const selectedIndex = options.findIndex((option) => option.value === selectedValue)

  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0) // option en surbrillance (souris ou clavier)
  const rootRef = useRef<HTMLDivElement>(null)
  const comboboxRef = useRef<HTMLDivElement>(null)

  // clic en dehors du composant -> on ferme la liste
  useEffect(() => {
    if (!open) return
    const closeIfOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', closeIfOutside)
    return () => document.removeEventListener('mousedown', closeIfOutside)
  }, [open])

  // garde l'option en surbrillance visible quand la liste défile
  useEffect(() => {
    if (open) document.getElementById(optionId(activeIndex))?.scrollIntoView?.({ block: 'nearest' })
  })

  const openList = () => {
    if (disabled) return
    setActiveIndex(Math.max(selectedIndex, 0)) // on part de l'option déjà choisie
    setOpen(true)
  }

  const choose = (index: number) => {
    const option = options[index]
    setOpen(false)
    if (!option || option.value === selectedValue) return
    if (value === undefined) setInternalValue(option.value)
    onChange?.(option.value)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return
    const last = options.length - 1

    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault() // sinon Espace et les flèches font défiler la page
        openList()
      }
      return
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setActiveIndex((index) => Math.min(index + 1, last))
        break
      case 'ArrowUp':
        event.preventDefault()
        setActiveIndex((index) => Math.max(index - 1, 0))
        break
      case 'Home':
        event.preventDefault()
        setActiveIndex(0)
        break
      case 'End':
        event.preventDefault()
        setActiveIndex(last)
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        choose(activeIndex)
        break
      case 'Escape':
        event.preventDefault()
        setOpen(false)
        break
      case 'Tab':
        setOpen(false) // on laisse le Tab passer au champ suivant
        break
    }
  }

  return (
    <div ref={rootRef} className={cn('flex flex-col gap-1.5', className)}>
      {/* un <span> et pas un <label> : <label for> ne marche qu'avec les vrais champs de formulaire */}
      <span
        id={labelId}
        onClick={() => comboboxRef.current?.focus()}
        className={cn('text-[13px] font-bold tracking-wide text-kl-teal uppercase', hideLabel && 'sr-only')}
      >
        {label}
      </span>

      <div className="relative">
        <div
          ref={comboboxRef}
          id={baseId}
          role="combobox"
          tabIndex={disabled ? -1 : 0}
          aria-labelledby={labelId}
          aria-controls={listboxId}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-activedescendant={open ? optionId(activeIndex) : undefined}
          aria-disabled={disabled || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={handleKeyDown}
          className={cn(
            'flex items-center justify-between gap-3 border-2 bg-white text-kl-grey-900 transition-colors duration-200 select-none',
            // même focus que TextField : contour lime dès que le champ a le focus (clic ou Tab)
            'focus:outline-3 focus:outline-offset-2 focus:outline-kl-lime-strong',
            error ? 'border-red-700' : 'border-kl-teal',
            compact ? 'px-3 py-1.5 text-sm' : 'px-4 py-3 text-base',
            disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer',
          )}
        >
          <span className="truncate">{options[selectedIndex]?.label ?? ''}</span>
          <ChevronIcon className={cn('shrink-0 text-kl-teal transition-transform duration-200', open && 'rotate-180')} />
        </div>

        <ul
          id={listboxId}
          role="listbox"
          aria-labelledby={labelId}
          hidden={!open}
          className={cn(
            'absolute inset-x-0 top-full z-30 m-0 mt-1.5 max-h-64 list-none overflow-y-auto',
            'border-t-3 border-kl-lime bg-kl-teal py-2 shadow-lg',
          )}
        >
          {options.map((option, index) => {
            const selected = index === selectedIndex
            const active = index === activeIndex
            return (
              <li
                key={option.value}
                id={optionId(index)}
                role="option"
                aria-selected={selected}
                // mousedown + preventDefault : le focus reste sur le champ (pas de « blur »)
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(index)}
                onMouseEnter={() => setActiveIndex(index)}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-3 font-semibold',
                  compact ? 'px-3 py-1.5 text-sm' : 'px-5 py-2 text-base',
                  // cn ne fusionne pas les classes en conflit : une seule couleur de texte à la fois
                  active ? 'bg-kl-teal-dark text-kl-lime' : 'text-white',
                )}
              >
                {option.label}
                {selected && <CheckIcon className="shrink-0 text-kl-lime" />}
              </li>
            )
          })}
        </ul>
      </div>

      {name && <input type="hidden" name={name} value={selectedValue} />}
      {error && (
        <p id={errorId} className="m-0 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true" className={className}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true" className={className}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}
