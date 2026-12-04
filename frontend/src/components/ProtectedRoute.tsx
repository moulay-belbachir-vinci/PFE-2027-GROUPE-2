import type { ReactNode } from 'react'
import { Navigate, useOutletContext } from 'react-router-dom'

import ForbiddenPage from '../pages/ForbiddenPage'
import { hasMinRole, type Role } from '../types/auth'
import type { Context } from '../types/context'

interface Props {
  /** Rôle minimum pour voir la page (`client` par défaut : il suffit d'être connecté) */
  minRole?: Role
  children: ReactNode
}

/**
 * Protège une page selon le rôle :
 *   <ProtectedRoute minRole="admin"><AdminPage /></ProtectedRoute>
 * - session en cours de chargement -> rien (on ne sait pas encore qui est connecté)
 * - pas connecté                   -> redirection vers /login
 * - rôle insuffisant               -> page 403 (l'URL ne change pas)
 */
const ProtectedRoute = ({ minRole = 'client', children }: Props) => {
  const { user, authLoading } = useOutletContext<Context>()

  if (authLoading) return null
  if (!user) return <Navigate to="/login" replace />
  if (!hasMinRole(user.role, minRole)) return <ForbiddenPage />

  return children
}

export default ProtectedRoute
