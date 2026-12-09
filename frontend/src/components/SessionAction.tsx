import { useState } from 'react'

import { Button } from './kineline'
import type { User } from '../types/auth'
import type { SessionPlanning } from '../types/sessionType'

interface Props {
  session: SessionPlanning
  /** L'utilisateur connecté (null si personne) : décide du bouton affiché */
  user: User | null
}

/**
 * Le bouton d'une séance dans le planning, selon qui regarde :
 * - admin               -> « Gérer » (inscrits, annulation de la séance)
 * - client ou visiteur  -> « Réserver » (un visiteur passera d'abord par la connexion)
 * - étudiant            -> rien
 * Rien non plus si la séance est annulée, terminée ou déjà commencée.
 */
const SessionAction = ({ session, user }: Props) => {
  // l'heure de référence est fixée à l'affichage de la carte (pas recalculée à chaque rendu)
  const [now] = useState(() => Date.now())

  if (session.status !== 'PLANNED') return null

  if (user?.role === 'admin') {
    return (
      <Button size="sm" variant="outline" to={`/admin/seances/${session.id}`}>
        Gérer
      </Button>
    )
  }

  const started = new Date(session.start_datetime).getTime() <= now
  if (started || user?.role === 'student') return null

  return (
    <Button size="sm" to={`/planning/${session.id}/reserver`} arrow>
      Réserver
    </Button>
  )
}

export default SessionAction
