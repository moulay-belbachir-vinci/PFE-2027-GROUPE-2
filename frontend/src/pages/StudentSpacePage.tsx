import { useOutletContext } from 'react-router-dom'

import type { Context } from '../types/context'

// Espace étudiant (/etudiant) : étudiants et admins. Contenu à venir.
const StudentSpacePage = () => {
  const { user } = useOutletContext<Context>()

  return (
    <main className="mx-auto flex max-w-(--container-kl) flex-col gap-4 px-6 py-16">
      <h1 className="text-4xl">Espace étudiant</h1>
      <p className="m-0">Bonjour {user?.first_name}, bienvenue dans l'espace étudiant.</p>
    </main>
  )
}

export default StudentSpacePage
