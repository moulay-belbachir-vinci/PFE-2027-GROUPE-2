import { useOutletContext } from 'react-router-dom'

import GenerateSessions from '../components/GenerateSessions'
import { Button } from '../components/kineline'
import type { Context } from '../types/context'

// Génération du planning (/planning/generate) : admins uniquement (la route est protégée).
// Le formulaire est un composant à part : il pourra être déplacé dans une popup de la page planning.
const GeneratePage = () => {
  const { activities, sessions, refreshSessions } = useOutletContext<Context>()

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-bold tracking-[0.12em] text-kl-teal uppercase">Administration</span>
          <h1 className="m-0 text-4xl">Générer le planning</h1>
          <p className="m-0">
            Crée les séances des activités choisies à partir de leurs créneaux horaires. Les séances déjà au
            planning ne sont pas recréées : on peut relancer une période sans doublon.
          </p>
        </div>
        <Button size="sm" variant="outline" to="/planning">
          Planning
        </Button>
      </div>

      <GenerateSessions activities={activities} sessions={sessions} onGenerated={refreshSessions} />
    </main>
  )
}

export default GeneratePage
