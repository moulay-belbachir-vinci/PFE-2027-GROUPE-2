import type { ReactNode } from 'react'
import { Navigate, useLocation, useOutletContext } from 'react-router-dom'

import ForbiddenPage from '../pages/ForbiddenPage'
import { isRoleAllowed, type Role } from '../types/auth'
import type { Context } from '../types/context'

interface Props {
  /** Rôle minimum pour voir la page (`client` par défaut : il suffit d'être connecté) */
  minRole?: Role
  /**
   * Liste exacte des rôles acceptés, à la place de `minRole`.
   * Pour une page réservée aux clients : le personnel n'est pas « au-dessus » d'un client,
   * c'est un autre type de compte.
   */
  roles?: readonly Role[]
  children: ReactNode
}

/**
 * Protège une page selon le rôle :
 *   <ProtectedRoute minRole="admin"><AdminPage /></ProtectedRoute>       // admin seulement
 *   <ProtectedRoute minRole="student"><StaffPage /></ProtectedRoute>     // étudiant ou admin
 *   <ProtectedRoute roles={['client']}><ClientPage /></ProtectedRoute>   // client seulement
 * - session en cours de chargement -> rien (on ne sait pas encore qui est connecté)
 * - pas connecté                   -> redirection vers /login (qui ramène ici après la connexion)
 * - rôle non accepté               -> page 403 (l'URL ne change pas)
 */
const ProtectedRoute = ({ minRole = 'client', roles, children }: Props) => {
  const { user, authLoading } = useOutletContext<Context>()
  const location = useLocation()

  if (authLoading) return null
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location.pathname + location.search,
          ...(roles ? { roles } : {}),
          ...(minRole !== 'client' ? { minRole } : {}),
        }}
      />
    )
  }
  if (!isRoleAllowed(user.role, minRole, roles)) return <ForbiddenPage />

  return children
}

export default ProtectedRoute
