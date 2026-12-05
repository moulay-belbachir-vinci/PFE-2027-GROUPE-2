import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from './cn'
import type { SelectOption } from './SelectField'

export interface MultiSelectFieldProps {
  /** Intitulé affiché au-dessus du champ (en majuscules, comme TextField) */
  label: string
  /** Les choix proposés, dans l'ordre */
  options: readonly SelectOption[]
  /** Valeurs cochées (mode contrôlé : le parent les garde dans son state) */
  value?: readonly string[]
  /** Valeurs cochées au départ (mode non contrôlé : le composant les garde lui-même) */
  defaultValue?: readonly string[]
  /** Appelé avec les valeurs cochées (dans l'ordre des options) à chaque case cochée / décochée */
  onChange?: (values: string[]) => void
  /** Texte du champ quand rien n'est coché */
  placeholder?: string
  /** Texte du champ quand tout est coché (sinon : la liste des intitulés) */
  allLabel?: string
  /** Message d'erreur sous le champ ; met aussi la bordure en rouge */
  error?: string
  /** Cache l'intitulé à l'écran mais le garde pour les lecteurs d'écran */
  hideLabel?: boolean
  /** Version plus petite, pour une barre de filtres */
  compact?: boolean
  disabled?: boolean
  /** Nom du champ dans un <form> (un <input type="hidden"> par valeur cochée) */
  name?: string
  id?: string
  /** Classes du bloc complet (intitulé + champ + erreur) */
  className?: string
}

/**
 * Liste déroulante à choix multiples, sœur de SelectField (même champ, même bloc teal).
 * Chaque option a une case à cocher ; la liste reste ouverte pendant qu'on coche.
 * Le champ résume la sélection : « Étudiant, Admin », `allLabel` si tout est coché,
 * `placeholder` si rien ne l'est.
 *
 * Clavier (WAI-ARIA « listbox » multiple dans un combobox) : Entrée / Espace / flèches ouvrent,
 * flèches / Début / Fin déplacent, Entrée / Espace cochent ou décochent, Échap ou Tab ferment.
 */
export function MultiSelectField({
  label,
  options,
  value,
  defaultValue,
  onChange,
  placeholder = 'Aucune sélection',
  allLabel,
  error,
  hideLabel = false,
  compact = false,
  disabled = false,
  name,
  id,
  className,
}: MultiSelectFieldProps) {
  const generatedId = useId()
  const baseId = id ?? generatedId
  const labelId = `${baseId}-label`
  const listboxId = `${baseId}-listbox`
  const errorId = `${baseId}-error`
  const optionId = (index: number) => `${baseId}-option-${index}`

  // contrôlé (value donné) ou non contrôlé (state interne)
  const [internalValue, setInternalValue] = useState<readonly string[]>(defaultValue ?? [])
  const selectedValues = value ?? internalValue
  const isSelected = (option: SelectOption) => selectedValues.includes(option.value)
  const selectedOptions = options.filter(isSelected)

  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)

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
    setActiveIndex(0)
    setOpen(true)
  }

  /** Coche ou décoche une option ; la liste reste ouverte. */
  const toggle = (index: number) => {
    const option = options[index]
    if (!option) return
    const toggled = isSelected(option)
      ? selectedValues.filter((v) => v !== option.value)
      : [...selectedValues, option.value]
    // toujours dans l'ordre des options, peu importe l'ordre des clics
    const next = options.map((o) => o.value).filter((v) => toggled.includes(v))
    if (value === undefined) setInternalValue(next)
    onChange?.(next)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return
    const last = options.length - 1

    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault()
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
        toggle(activeIndex)
        break
      case 'Escape':
        event.preventDefault()
        setOpen(false)
        break
      case 'Tab':
        setOpen(false)
        break
    }
  }

  let summary: string
  if (selectedOptions.length === 0) summary = placeholder
  else if (allLabel && selectedOptions.length === options.length) summary = allLabel
  else summary = selectedOptions.map((option) => option.label).join(', ')

  return (
    <div ref={rootRef} className={cn('flex flex-col gap-1.5', className)}>
      <span
        id={labelId}
        onClick={() => document.getElementById(baseId)?.focus()}
        className={cn('text-[13px] font-bold tracking-wide text-kl-teal uppercase', hideLabel && 'sr-only')}
      >
        {label}
      </span>

      <div className="relative">
        <div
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
            'flex items-center justify-between gap-3 border-2 bg-white transition-colors duration-200 select-none',
            'focus:outline-3 focus:outline-offset-2 focus:outline-kl-lime-strong',
            error ? 'border-red-700' : 'border-kl-teal',
            compact ? 'px-3 py-1.5 text-sm' : 'px-4 py-3 text-base',
            disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer',
            // le placeholder en gris, comme celui de TextField
            selectedOptions.length === 0 ? 'text-kl-grey-500' : 'text-kl-grey-900',
          )}
        >
          <span className="truncate">{summary}</span>
          <ChevronIcon className={cn('shrink-0 text-kl-teal transition-transform duration-200', open && 'rotate-180')} />
        </div>

        <ul
          id={listboxId}
          role="listbox"
          aria-labelledby={labelId}
          aria-multiselectable="true"
          hidden={!open}
          className={cn(
            'absolute inset-x-0 top-full z-30 m-0 mt-1.5 max-h-64 list-none overflow-y-auto',
            'border-t-3 border-kl-lime bg-kl-teal py-2 shadow-lg',
          )}
        >
          {options.map((option, index) => {
            const selected = isSelected(option)
            const active = index === activeIndex
            return (
              <li
                key={option.value}
                id={optionId(index)}
                role="option"
                aria-selected={selected}
                onMouseDown={(event) => event.preventDefault()} // le focus reste sur le champ
                onClick={() => toggle(index)}
                onMouseEnter={() => setActiveIndex(index)}
                className={cn(
                  'flex cursor-pointer items-center gap-3 font-semibold',
                  compact ? 'px-3 py-1.5 text-sm' : 'px-5 py-2 text-base',
                  active ? 'bg-kl-teal-dark text-kl-lime' : 'text-white',
                )}
              >
                <Checkbox checked={selected} />
                {option.label}
              </li>
            )
          })}
        </ul>
      </div>

      {name && selectedValues.map((v) => <input key={v} type="hidden" name={name} value={v} />)}
      {error && (
        <p id={errorId} className="m-0 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}

/** Case décorative : l'état coché est annoncé par aria-selected sur l'option. */
function Checkbox({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-4 shrink-0 items-center justify-center border-2 border-kl-lime',
        checked ? 'bg-kl-lime text-kl-teal' : 'bg-transparent',
      )}
    >
      {checked && (
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      )}
    </span>
  )
}

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true" className={className}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}
