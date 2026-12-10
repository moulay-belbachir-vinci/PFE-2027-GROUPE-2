import { render } from '@testing-library/react'
import { Outlet, RouterProvider, createMemoryRouter, type RouteObject } from 'react-router-dom'
import { vi } from 'vitest'

import type { Role, User } from '../types/auth'
import type { Context } from '../types/context'

/** Un utilisateur de test avec le rôle demandé. */
function userWithRole(role: Role): User {
  return {
    id: '0190a7c2-0000-7000-8000-000000000001',
    first_name: 'Jane',
    last_name: 'Doe',
    email: 'jane@kineline.be',
    role,
  }
}

/**
 * Affiche `routes` sous une fausse App qui fournit `context` via <Outlet context>,
 * comme le fait la vraie App. Les champs non donnés ont une valeur par défaut
 * (déconnecté, login/logout = vi.fn()).
 */
function renderWithContext(routes: RouteObject[], options: { context?: Partial<Context>; initialPath?: string } = {}) {
  const context: Context = {
    activities: [],
    sessions: [],
    closures: [],
    onPlanningSessionAdd: vi.fn(),
    onClosureAdd: vi.fn(),
    onClosureDelete: vi.fn(),
    onClosureUpdate: vi.fn(),
    onScheduleDelete: vi.fn(),
    onScheduleAdd: vi.fn(),
    onScheduleUpdate: vi.fn(),
    refreshSessions: vi.fn(),
    onClosureAdd: vi.fn(),
    onClosureDelete: vi.fn(),
    onClosureUpdate: vi.fn(),
    onScheduleDelete: vi.fn(),
    onScheduleAdd: vi.fn(),
    onScheduleUpdate: vi.fn(),
    user: null,
    authLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
    ...options.context,
  }
  const router = createMemoryRouter([{ path: '/', element: <Outlet context={context} />, children: routes }], {
    initialEntries: [options.initialPath ?? '/'],
  })
  render(<RouterProvider router={router} />)
  return { router, context }
}

export { renderWithContext, userWithRole }
