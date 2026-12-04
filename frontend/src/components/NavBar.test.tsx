import { fireEvent, render, screen } from '@testing-library/react'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { userWithRole } from '../test/renderWithContext'
import type { User } from '../types/auth'
import Navbar from './NavBar'

function renderNavbar(user: User | null, onLogout = vi.fn()) {
  const router = createMemoryRouter([{ path: '*', element: <Navbar user={user} onLogout={onLogout} /> }], {
    initialEntries: ['/activities'],
  })
  render(<RouterProvider router={router} />)
  return { router, onLogout }
}

/** Les libellés des boutons du menu, dans l'ordre. */
const menu = () => screen.getAllByRole('button').map((button) => button.textContent)

describe('Navbar', () => {
  it('affiche « Connexion » quand personne n’est connecté', () => {
    renderNavbar(null)

    expect(menu()).toEqual(['Home', 'Activite', 'Connexion'])
  })

  it('affiche l’espace client et la déconnexion pour un client', () => {
    renderNavbar(userWithRole('client'))

    expect(menu()).toEqual(['Home', 'Activite', 'Mon espace', 'Déconnexion'])
  })

  it('ajoute l’espace étudiant pour un étudiant', () => {
    renderNavbar(userWithRole('student'))

    expect(menu()).toEqual(['Home', 'Activite', 'Mon espace', 'Espace étudiant', 'Déconnexion'])
  })

  it('ajoute l’administration pour un admin', () => {
    renderNavbar(userWithRole('admin'))

    expect(menu()).toEqual(['Home', 'Activite', 'Mon espace', 'Administration', 'Déconnexion'])
  })

  it.each([
    ['Mon espace', 'admin', '/espace'],
    ['Espace étudiant', 'student', '/etudiant'],
    ['Administration', 'admin', '/admin'],
  ] as const)('« %s » mène à %s', (label, role, path) => {
    const { router } = renderNavbar(userWithRole(role))

    fireEvent.click(screen.getByRole('button', { name: label }))

    expect(router.state.location.pathname).toBe(path)
  })

  it('« Connexion » mène à /login', () => {
    const { router } = renderNavbar(null)

    fireEvent.click(screen.getByRole('button', { name: 'Connexion' }))

    expect(router.state.location.pathname).toBe('/login')
  })

  it('« Déconnexion » déconnecte puis redirige vers /login', () => {
    const { router, onLogout } = renderNavbar(userWithRole('client'))

    fireEvent.click(screen.getByRole('button', { name: 'Déconnexion' }))

    expect(onLogout).toHaveBeenCalledOnce()
    expect(router.state.location.pathname).toBe('/login')
  })
})
