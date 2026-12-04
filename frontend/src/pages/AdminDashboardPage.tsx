import { useOutletContext } from 'react-router-dom'

import type { Context } from '../types/context'

// Tableau de bord admin (/admin) : admins uniquement. Contenu à venir.
const AdminDashboardPage = () => {
  const { user } = useOutletContext<Context>()

  return (
    <main className="mx-auto flex max-w-(--container-kl) flex-col gap-4 px-6 py-16">
      <h1 className="text-4xl">Tableau de bord</h1>
      <p className="m-0">Bonjour {user?.first_name}, bienvenue dans l'administration.</p>
    </main>
  )
}

export default AdminDashboardPage
