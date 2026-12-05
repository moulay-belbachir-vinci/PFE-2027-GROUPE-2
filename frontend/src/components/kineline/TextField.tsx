import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from './cn'

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Intitulé affiché au-dessus du champ (en majuscules, comme les boutons) */
  label: string
  /** Message d'erreur sous le champ ; met aussi la bordure en rouge */
  error?: string
  /** Contenu collé à droite dans le champ (ex. le bouton « œil » de PasswordField) */
  endAdornment?: ReactNode
  /** Classes du bloc complet (intitulé + champ + erreur) */
  className?: string
}

/**
 * Champ texte Kineline : angles droits, bordure teal, focus lime comme les boutons.
 * Accepte toutes les props d'un <input> (type, value, onChange, required, autoComplete…).
 */
export function TextField({ label, error, endAdornment, className, id, ...inputProps }: TextFieldProps) {
  // relie le <label> à l'<input> (clic sur l'intitulé = focus, lecteurs d'écran)
  const generatedId = useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={inputId} className="text-[13px] font-bold tracking-wide text-kl-teal uppercase">
        {label}
      </label>
      <div
        className={cn(
          'flex items-stretch border-2 bg-white transition-colors duration-200',
          'focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-kl-lime-strong',
          error ? 'border-red-700' : 'border-kl-teal',
          inputProps.disabled && 'opacity-45',
        )}
      >
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="min-w-0 flex-1 bg-transparent px-4 py-3 text-base text-kl-grey-900 outline-none placeholder:text-kl-grey-500/70 disabled:cursor-not-allowed"
          {...inputProps}
        />
        {endAdornment}
      </div>
      {error && (
        <p id={errorId} className="m-0 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
