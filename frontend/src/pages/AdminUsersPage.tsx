import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import { Button, SelectField, Table, TextField, type TableColumn } from '../components/kineline'
import { ApiError } from '../services/apiClient'
import { getUsers, updateStaffRole } from '../services/users'
import { ROLES, ROLE_LABELS, type StaffRole, type UserAccount } from '../types/auth'
import type { Context } from '../types/context'
import { matchesSearch } from '../utils/search'

/** Les choix du select, dans l'ordre de la hiérarchie. */
const ROLE_OPTIONS = ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }))

const fullName = (user: UserAccount) => `${user.first_name} ${user.last_name}`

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
  const [savingIds, setSavingIds] = useState<string[]>([]) // comptes dont le rôle est en cours d'envoi
  const [roleErrors, setRoleErrors] = useState<Record<string, string>>({}) // id -> message d'erreur
  const [status, setStatus] = useState('') // confirmation du dernier changement

  const initUsers = async () => {
    try {
      const users = await getUsers()
      setUsers(users)
    } catch {
      setError('Impossible de charger les comptes pour le moment, réessayez plus tard.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    initUsers()
  }, [])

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
  const filteredUsers = users.filter((user) => matchesSearch([user.first_name, user.last_name, user.email], search))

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
      render: (user) => (
        <SelectField
          label={`Rôle de ${fullName(user)}`}
          hideLabel
          compact
          options={ROLE_OPTIONS}
          value={user.role}
          onChange={(role) => changeRole(user, role as StaffRole)}
          // un admin ne peut pas changer son propre rôle (le backend refuse aussi : 403)
          disabled={user.id === me?.id || savingIds.includes(user.id)}
          error={roleErrors[user.id]}
        />
      ),
    },
  ]

  return (
    <main className="flex flex-col gap-8 px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="m-0 text-4xl">Comptes</h1>
        <Button to="/admin" size="sm" variant="outline">
          Tableau de bord
        </Button>
      </div>

      <TextField
        label="Rechercher"
        type="search"
        placeholder="Prénom, nom ou email"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="max-w-120"
      />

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
              ? `${filteredUsers.length} compte${filteredUsers.length > 1 ? 's' : ''} sur ${users.length}`
              : `${users.length} compte${users.length > 1 ? 's' : ''}`}
          </p>

          <Table
            columns={columns}
            rows={filteredUsers}
            rowKey={(user) => user.id}
            caption="Comptes"
            emptyMessage={search.trim() ? `Aucun compte ne correspond à « ${search.trim()} ».` : 'Aucun compte.'}
          />
        </>
      )}
    </main>
  )
}

export default AdminUsersPage
