import { fireEvent, render, screen, within } from '@testing-library/react'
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

/** Les libellés des liens du menu, dans l'ordre. */
const menuLinks = () =>
  within(screen.getByRole('navigation'))
    .getAllByRole('link')
    .map((link) => link.textContent)

describe('Navbar', () => {
  it('affiche le logo vers l’accueil', () => {
    renderNavbar(null)

    expect(screen.getByRole('link', { name: 'Accueil Kineline' }).getAttribute('href')).toBe('/')
  })

  it('affiche les activités et « Connexion » quand personne n’est connecté', () => {
    renderNavbar(null)

    expect(menuLinks()).toEqual(['Activités', 'Connexion'])
    expect(screen.queryByRole('button', { name: 'Déconnexion' })).toBeNull()
  })

  it('affiche l’espace client et la déconnexion pour un client', () => {
    renderNavbar(userWithRole('client'))

    expect(menuLinks()).toEqual(['Activités', 'Mon espace'])
    expect(screen.getByRole('button', { name: 'Déconnexion' })).toBeTruthy()
  })

  it('affiche les clients et l’espace étudiant pour un étudiant', () => {
    renderNavbar(userWithRole('student'))

    expect(menuLinks()).toEqual(['Activités', 'Clients', 'Espace étudiant'])
  })

  it('affiche les clients et l’administration pour un admin', () => {
    renderNavbar(userWithRole('admin'))

    expect(menuLinks()).toEqual(['Activités', 'Clients', 'Administration'])
  })

  it.each([
    ['Activités', 'client', '/activities'],
    ['Mon espace', 'client', '/espace'],
    ['Espace étudiant', 'student', '/etudiant'],
    ['Clients', 'student', '/clients'],
    ['Administration', 'admin', '/admin'],
  ] as const)('« %s » mène à %s', (label, role, path) => {
    const { router } = renderNavbar(userWithRole(role))

    fireEvent.click(screen.getByRole('link', { name: label }))

    expect(router.state.location.pathname).toBe(path)
  })

  it('« Connexion » mène à /login', () => {
    const { router } = renderNavbar(null)

    fireEvent.click(screen.getByRole('link', { name: 'Connexion' }))

    expect(router.state.location.pathname).toBe('/login')
  })

  it('« Déconnexion » déconnecte puis redirige vers /login', () => {
    const { router, onLogout } = renderNavbar(userWithRole('client'))

    fireEvent.click(screen.getByRole('button', { name: 'Déconnexion' }))

    expect(onLogout).toHaveBeenCalledOnce()
    expect(router.state.location.pathname).toBe('/login')
  })
})
