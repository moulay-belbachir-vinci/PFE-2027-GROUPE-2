import { useOutletContext } from 'react-router-dom'

import { Button } from '../components/kineline'
import type { Context } from '../types/context'

// Tableau de bord admin (/admin) : admins uniquement.
const AdminDashboardPage = () => {
  const { user } = useOutletContext<Context>()

  return (
    <main className="flex flex-col gap-4 px-6 py-16">
      <h1 className="text-4xl">Tableau de bord</h1>
      <p className="m-0">Bonjour {user?.first_name}, bienvenue dans l'administration.</p>
      <div>
        <Button to="/admin/utilisateurs">Gérer les comptes</Button>
      </div>
    </main>
  )
}

export default AdminDashboardPage
