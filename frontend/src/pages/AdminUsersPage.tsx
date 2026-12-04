import { useEffect, useState } from 'react'

import { Button, TextField } from '../components/kineline'
import { getUsers } from '../services/users'
import { ROLE_LABELS, type UserAccount } from '../types/auth'

/** Minuscules et sans accents : « Élodie » et « elodie » se retrouvent. */
const normalize = (text: string) =>
  text
    .normalize('NFD') // sépare chaque lettre de son accent (é -> e + ´)
    .replace(/\p{Diacritic}/gu, '') // puis retire les accents
    .toLowerCase()

/** Un compte correspond si CHAQUE mot cherché apparaît dans son prénom, nom ou email. */
function matches(user: UserAccount, search: string): boolean {
  const haystack = normalize(`${user.first_name} ${user.last_name} ${user.email}`)
  return normalize(search)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word))
}

// Gestion des comptes (/admin/utilisateurs) : admins uniquement.
const AdminUsersPage = () => {
  const [users, setUsers] = useState<UserAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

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

  // calculé à chaque rendu : pas besoin d'un state en plus pour la liste filtrée
  const filteredUsers = users.filter((user) => matches(user, search))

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
          {/* aria-live : un lecteur d'écran annonce le nouveau nombre quand la recherche change */}
          <p className="m-0 text-sm" aria-live="polite">
            {search.trim()
              ? `${filteredUsers.length} compte${filteredUsers.length > 1 ? 's' : ''} sur ${users.length}`
              : `${users.length} compte${users.length > 1 ? 's' : ''}`}
          </p>

          {filteredUsers.length === 0 ? (
            <p className="m-0">{search.trim() ? `Aucun compte ne correspond à « ${search.trim()} ».` : 'Aucun compte.'}</p>
          ) : (
            // overflow-x-auto : sur mobile, le tableau défile au lieu de déborder de l'écran
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead className="bg-kl-teal text-[13px] tracking-wide text-white uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-bold">Nom</th>
                    <th scope="col" className="px-4 py-3 font-bold">Email</th>
                    <th scope="col" className="px-4 py-3 font-bold">Rôle</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className="border-b border-kl-grey-200 odd:bg-white even:bg-kl-grey-100">
                      <td className="px-4 py-3 font-semibold text-kl-grey-900">
                        {user.first_name} {user.last_name}
                      </td>
                      <td className="px-4 py-3">{user.email}</td>
                      <td className="px-4 py-3">{ROLE_LABELS[user.role]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </main>
  )
}

export default AdminUsersPage
