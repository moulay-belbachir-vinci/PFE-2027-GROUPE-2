import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import { Button, MultiSelectField, SelectField, Table, TextField, type TableColumn } from '../components/kineline'
import CreateStaffForm from '../components/CreateStaffForm'
import { ApiError } from '../services/apiClient'
import { getUsers, updateStaffRole } from '../services/users'
import { ROLES, ROLE_LABELS, STAFF_ROLES, isStaffRole, type Role, type StaffRole, type UserAccount } from '../types/auth'
import type { Context } from '../types/context'
import { matchesSearch } from '../utils/search'

/** Les choix du filtre : tous les rôles, dans l'ordre de la hiérarchie. */
const FILTER_OPTIONS = ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }))

/** Les choix du select de rôle : le personnel seulement (un client reste client). */
const STAFF_OPTIONS = STAFF_ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }))

/** Filtre par défaut : le personnel. Les clients ont leur propre page, mais l'admin peut les afficher ici. */
const DEFAULT_ROLES: Role[] = [...STAFF_ROLES]

const fullName = (user: UserAccount) => `${user.first_name} ${user.last_name}`

/** Même ordre que le backend : nom puis prénom. */
const byName = (a: UserAccount, b: UserAccount) =>
  a.last_name.localeCompare(b.last_name, 'fr') || a.first_name.localeCompare(b.first_name, 'fr')

/** Message affiché sous le select quand le changement de rôle échoue. */
function roleErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) return 'Vous ne pouvez pas modifier ce rôle.'
  if (error instanceof ApiError && error.status === 404) return "Ce compte n'existe plus."
  return 'Changement impossible pour le moment, réessayez plus tard.'
}

// Gestion des comptes (/admin/utilisateurs) : admins uniquement.
const AdminUsersPage = () => {
  const { user: me } = useOutletContext<Context>()
  const [users, setUsers] = useState<UserAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [roles, setRoles] = useState<Role[]>(DEFAULT_ROLES) // rôles cochés dans le filtre
  const [showForm, setShowForm] = useState(false)
  const [savingIds, setSavingIds] = useState<string[]>([]) // comptes dont le rôle est en cours d'envoi
  const [roleErrors, setRoleErrors] = useState<Record<string, string>>({}) // id -> message d'erreur
  const [status, setStatus] = useState('') // confirmation du dernier changement

  // recharge la liste à chaque changement du filtre (le backend filtre : GET /users?roles=…)
  useEffect(() => {
    if (roles.length === 0) return // rien de coché : pas besoin de demander une liste vide au backend

    // Si le filtre change avant la réponse, l'ancienne réponse est ignorée :
    // sans ça, une réponse lente pourrait arriver après la nouvelle et l'écraser.
    let ignore = false
    const initUsers = async () => {
      try {
        const users = await getUsers(roles)
        if (!ignore) setUsers(users)
      } catch {
        if (!ignore) setError('Impossible de charger les comptes pour le moment, réessayez plus tard.')
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    initUsers()
    return () => {
      ignore = true
    }
  }, [roles])

  /** Ajoute le nouveau compte à la liste, s'il fait partie des rôles affichés. */
  const addCreated = (account: UserAccount) => {
    setStatus('')
    if (roles.includes(account.role)) setUsers((users) => [...users, account].sort(byName))
  }

  const changeRolesFilter = (values: string[]) => {
    const next = values as Role[] // les valeurs viennent de FILTER_OPTIONS : ce sont des rôles
    setRoles(next)
    setError(null)
    setStatus('')
    setLoading(next.length > 0)
  }

  const changeRole = async (account: UserAccount, role: StaffRole) => {
    setStatus('')
    setSavingIds((ids) => [...ids, account.id])
    setRoleErrors((errors) => {
      const { [account.id]: _previous, ...others } = errors // retire l'ancienne erreur de ce compte
      return others
    })
    try {
      // pas de mise à jour « optimiste » : la ligne change seulement quand le backend a accepté
      const updated = await updateStaffRole(account.id, role)
      setUsers((users) => users.map((user) => (user.id === updated.id ? updated : user)))
      setStatus(`Rôle de ${fullName(updated)} changé en ${ROLE_LABELS[updated.role]}.`)
    } catch (error) {
      setRoleErrors((errors) => ({ ...errors, [account.id]: roleErrorMessage(error) }))
    } finally {
      setSavingIds((ids) => ids.filter((id) => id !== account.id))
    }
  }

  // calculé à chaque rendu : pas besoin d'un state en plus pour la liste filtrée
  const filteredUsers =
    roles.length === 0 ? [] : users.filter((user) => matchesSearch([user.first_name, user.last_name, user.email], search))
  const total = roles.length === 0 ? 0 : users.length

  const columns: TableColumn<UserAccount>[] = [
    {
      key: 'name',
      header: 'Nom',
      render: (user) => (
        <>
          <span>{fullName(user)}</span>
          {user.id === me?.id && <span className="ml-2 font-normal text-kl-grey-500">(vous)</span>}
        </>
      ),
    },
    { key: 'email', header: 'Email', secondary: true, render: (user) => user.email },
    {
      key: 'role',
      header: 'Rôle',
      className: 'w-36 sm:w-56',
      render: (user) =>
        isStaffRole(user.role) ? (
          <SelectField
            label={`Rôle de ${fullName(user)}`}
            hideLabel
            compact
            options={STAFF_OPTIONS}
            value={user.role}
            onChange={(role) => changeRole(user, role as StaffRole)}
            // un admin ne peut pas changer son propre rôle (le backend refuse aussi : 403)
            disabled={user.id === me?.id || savingIds.includes(user.id)}
            error={roleErrors[user.id]}
          />
        ) : (
          // un client reste client : son rôle est affiché, pas modifiable
          <span className="px-3 text-sm">{ROLE_LABELS[user.role]}</span>
        ),
    },
  ]

  return (
    <main className="flex flex-col gap-8 px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="m-0 text-4xl">Comptes</h1>
        <div className="flex flex-wrap gap-3">
          {!showForm && (
            <Button size="sm" onClick={() => setShowForm(true)}>
              Nouveau compte
            </Button>
          )}
          <Button to="/admin" size="sm" variant="outline">
            Tableau de bord
          </Button>
        </div>
      </div>

      {showForm && <CreateStaffForm onCreated={addCreated} onClose={() => setShowForm(false)} />}

      <div className="flex flex-wrap items-start gap-4">
        <TextField
          label="Rechercher"
          type="search"
          placeholder="Prénom, nom ou email"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-full max-w-120"
        />
        <MultiSelectField
          label="Rôles"
          options={FILTER_OPTIONS}
          value={roles}
          onChange={changeRolesFilter}
          allLabel="Tous les rôles"
          placeholder="Aucun rôle"
          className="w-full max-w-72"
        />
      </div>

      {loading && <p className="m-0">Chargement des comptes…</p>}

      {error && (
        <p role="alert" className="m-0 font-medium text-red-700">
          {error}
        </p>
      )}

      {!loading && !error && (
        <>
          {/* role="status" : la confirmation est annoncée par les lecteurs d'écran */}
          <p role="status" className="m-0 font-medium text-kl-teal empty:hidden">
            {status}
          </p>

          {/* aria-live : un lecteur d'écran annonce le nouveau nombre quand la recherche change */}
          <p className="m-0 text-sm" aria-live="polite">
            {search.trim()
              ? `${filteredUsers.length} compte${filteredUsers.length > 1 ? 's' : ''} sur ${total}`
              : `${total} compte${total > 1 ? 's' : ''}`}
          </p>

          <Table
            columns={columns}
            rows={filteredUsers}
            rowKey={(user) => user.id}
            caption="Comptes"
            emptyMessage={
              roles.length === 0
                ? 'Cochez au moins un rôle pour afficher des comptes.'
                : search.trim()
                  ? `Aucun compte ne correspond à « ${search.trim()} ».`
                  : 'Aucun compte.'
            }
          />
        </>
      )}
    </main>
  )
}

export default AdminUsersPage
