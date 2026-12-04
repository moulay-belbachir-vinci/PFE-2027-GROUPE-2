import { useOutletContext } from 'react-router-dom'

import type { Context } from '../types/context'

// Espace client (/espace) : accessible à tout utilisateur connecté. Contenu à venir.
const ClientSpacePage = () => {
  const { user } = useOutletContext<Context>()

  return (
    <main className="mx-auto flex max-w-(--container-kl) flex-col gap-4 px-6 py-16">
      <h1 className="text-4xl">Mon espace</h1>
      <p className="m-0">Bonjour {user?.first_name}, bienvenue dans votre espace client.</p>
    </main>
  )
}

export default ClientSpacePage
