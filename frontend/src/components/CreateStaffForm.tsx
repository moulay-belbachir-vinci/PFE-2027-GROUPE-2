import { useState, type FormEvent } from 'react'

import { Button, SelectField, TextField } from './kineline'
import { ApiError } from '../services/apiClient'
import { createStaff } from '../services/users'
import { ROLE_LABELS, STAFF_ROLES, type NewStaffAccount, type StaffRole, type UserAccount } from '../types/auth'
import { MIN_PASSWORD_LENGTH, generatePassword } from '../utils/password'

const STAFF_OPTIONS = STAFF_ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }))

const EMPTY: NewStaffAccount = {
  first_name: '',
  last_name: '',
  email: '',
  birth_date: '',
  password: '',
  role: 'student',
}

type FieldErrors = Partial<Record<keyof NewStaffAccount, string>>

/** Mêmes règles que le backend : on prévient tout de suite, le backend revérifie de toute façon. */
function validate(account: NewStaffAccount): FieldErrors {
  const errors: FieldErrors = {}
  if (!account.first_name.trim()) errors.first_name = 'Le prénom est obligatoire.'
  if (!account.last_name.trim()) errors.last_name = 'Le nom est obligatoire.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.email.trim())) errors.email = 'Adresse email invalide.'
  if (!account.birth_date) errors.birth_date = 'La date de naissance est obligatoire.'
  if (account.password.length < MIN_PASSWORD_LENGTH)
    errors.password = `Au moins ${MIN_PASSWORD_LENGTH} caractères.`
  return errors
}

/** Aujourd'hui au format "AAAA-MM-JJ" (heure locale), pour le `max` du champ date. */
function today(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

interface Props {
  /** Appelé avec le compte renvoyé par le backend (pour l'ajouter à la liste) */
  onCreated: (account: UserAccount) => void
  /** Ferme le formulaire */
  onClose: () => void
}

/**
 * Formulaire « Nouveau compte » du personnel (POST /users).
 * Le mot de passe est choisi par l'admin, ou généré, et affiché en clair : l'admin doit le
 * transmettre à la personne. Après la création, il est rappelé une dernière fois.
 */
const CreateStaffForm = ({ onCreated, onClose }: Props) => {
  const [account, setAccount] = useState<NewStaffAccount>(EMPTY)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [created, setCreated] = useState<{ account: UserAccount; password: string } | null>(null)

  /** Met à jour un champ et efface son erreur. */
  const update = <K extends keyof NewStaffAccount>(field: K, value: NewStaffAccount[K]) => {
    setAccount((account) => ({ ...account, [field]: value }))
    setErrors((errors) => ({ ...errors, [field]: undefined }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')
    const found = validate(account)
    setErrors(found)
    if (Object.values(found).some(Boolean)) return

    setSubmitting(true)
    try {
      const newAccount = await createStaff(account)
      setCreated({ account: newAccount, password: account.password })
      onCreated(newAccount)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setErrors({ email: 'Un compte existe déjà avec cet email.' })
      } else if (error instanceof ApiError && error.status === 422) {
        setFormError(error.message) // message du backend, ex. « Date de naissance invalide »
      } else {
        setFormError('Création impossible pour le moment, réessayez plus tard.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const startOver = () => {
    setAccount(EMPTY)
    setErrors({})
    setCreated(null)
  }

  if (created) {
    const { account: newAccount, password } = created
    return (
      <section aria-label="Compte créé" className="flex flex-col gap-4 border-l-6 border-kl-lime bg-kl-grey-100 px-6 py-5">
        <p role="status" className="m-0 font-semibold text-kl-teal">
          Compte {ROLE_LABELS[newAccount.role].toLowerCase()} créé pour {newAccount.first_name} {newAccount.last_name}.
        </p>
        <p className="m-0">Transmettez-lui ses identifiants : le mot de passe ne sera plus affiché.</p>
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="font-semibold">Email</dt>
          <dd className="m-0 break-all">{newAccount.email}</dd>
          <dt className="font-semibold">Mot de passe</dt>
          <dd className="m-0 font-mono break-all">{password}</dd>
        </dl>
        <div className="flex flex-wrap gap-3">
          <Button size="sm" onClick={startOver}>
            Créer un autre compte
          </Button>
          <Button size="sm" variant="outline" onClick={onClose}>
            Fermer
          </Button>
        </div>
      </section>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate // nos propres messages, pas les bulles du navigateur
      aria-label="Nouveau compte du personnel"
      className="flex flex-col gap-6 border-2 border-kl-grey-200 bg-white px-6 py-6"
    >
      <h2 className="m-0 text-2xl">Nouveau compte</h2>

      {formError && (
        <p role="alert" className="m-0 border-l-6 border-red-700 bg-red-50 px-4 py-3 font-medium text-red-700">
          {formError}
        </p>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        <TextField
          label="Prénom"
          autoComplete="off"
          value={account.first_name}
          onChange={(e) => update('first_name', e.target.value)}
          error={errors.first_name}
        />
        <TextField
          label="Nom"
          autoComplete="off"
          value={account.last_name}
          onChange={(e) => update('last_name', e.target.value)}
          error={errors.last_name}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="off"
          value={account.email}
          onChange={(e) => update('email', e.target.value)}
          error={errors.email}
        />
        <TextField
          label="Date de naissance"
          type="date"
          min="1900-01-01"
          max={today()}
          value={account.birth_date}
          onChange={(e) => update('birth_date', e.target.value)}
          error={errors.birth_date}
        />
        <TextField
          label="Mot de passe"
          // en clair (pas PasswordField) : l'admin doit pouvoir le lire pour le transmettre
          type="text"
          autoComplete="new-password"
          spellCheck={false}
          value={account.password}
          onChange={(e) => update('password', e.target.value)}
          error={errors.password}
          endAdornment={
            <button
              type="button"
              onClick={() => update('password', generatePassword())}
              className="cursor-pointer border-l-2 border-kl-teal bg-kl-teal px-4 text-[13px] font-bold tracking-wide text-white uppercase transition-colors hover:bg-kl-teal-dark hover:text-kl-lime"
            >
              Générer
            </button>
          }
        />
        <SelectField
          label="Rôle"
          options={STAFF_OPTIONS}
          value={account.role}
          onChange={(role) => update('role', role as StaffRole)}
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Création…' : 'Créer le compte'}
        </Button>
        <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
          Annuler
        </Button>
      </div>
    </form>
  )
}

export default CreateStaffForm
