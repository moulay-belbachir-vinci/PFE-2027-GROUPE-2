import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { Table, TextField, type TableColumn } from '../components/kineline'
import { getClients } from '../services/users'
import type { UserAccount } from '../types/auth'
import { matchesSearch } from '../utils/search'

/** "2000-01-31" -> "31/01/2000" (sans passer par Date : pas de décalage de fuseau horaire). */
const formatDate = (isoDate: string) => isoDate.split('-').reverse().join('/')

const COLUMNS: TableColumn<UserAccount>[] = [
  { key: 'name', header: 'Nom', render: (client) => <Link to={`/clients/${client.id}`} className="font-semibold text-kl-teal">{`${client.first_name} ${client.last_name}`}</Link> },  { key: 'email', header: 'Email', secondary: true, render: (client) => client.email },
  { key: 'birth_date', header: 'Naissance', className: 'w-28 sm:w-40', render: (client) => formatDate(client.birth_date) },
]

// Liste des clients (/clients) : le personnel (étudiants et admins), en lecture seule.
const ClientsPage = () => {
  const [clients, setClients] = useState<UserAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const initClients = async () => {
    try {
      const clients = await getClients()
      setClients(clients)
    } catch {
      setError('Impossible de charger les clients pour le moment, réessayez plus tard.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    initClients()
  }, [])

  const filteredClients = clients.filter((client) =>
    matchesSearch([client.first_name, client.last_name, client.email], search),
  )

  return (
    <main className="flex flex-col gap-8 px-6 py-16">
      <h1 className="m-0 text-4xl">Clients</h1>

      <TextField
        label="Rechercher"
        type="search"
        placeholder="Prénom, nom ou email"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="max-w-120"
      />

      {loading && <p className="m-0">Chargement des clients…</p>}

      {error && (
        <p role="alert" className="m-0 font-medium text-red-700">
          {error}
        </p>
      )}

      {!loading && !error && (
        <>
          <p className="m-0 text-sm" aria-live="polite">
            {search.trim()
              ? `${filteredClients.length} client${filteredClients.length > 1 ? 's' : ''} sur ${clients.length}`
              : `${clients.length} client${clients.length > 1 ? 's' : ''}`}
          </p>

          <Table
            columns={COLUMNS}
            rows={filteredClients}
            rowKey={(client) => client.id}
            caption="Clients"
            emptyMessage={search.trim() ? `Aucun client ne correspond à « ${search.trim()} ».` : 'Aucun client.'}
          />
        </>
      )}
    </main>
  )
}

export default ClientsPage
