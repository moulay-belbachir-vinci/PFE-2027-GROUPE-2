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

/** Les libellés des liens de navigation, dans l'ordre (hors menu profil fermé). */
const menuLinks = () =>
  within(screen.getByRole('navigation'))
    .getAllByRole('link')
    .map((link) => link.textContent)

const profileButton = () => screen.getByRole('button', { name: 'Menu du profil de Jane Doe' })

/** Ouvre le menu profil et renvoie les libellés de ses entrées (l'aria-label s'il y en a un). */
function openProfileMenu() {
  fireEvent.click(profileButton())
  return within(screen.getByRole('menu'))
    .getAllByRole('menuitem')
    .map((item) => item.getAttribute('aria-label') ?? item.textContent)
}

describe('Navbar', () => {
  it('affiche le logo vers l’accueil', () => {
    renderNavbar(null)

    expect(screen.getByRole('link', { name: 'Accueil Kineline' }).getAttribute('href')).toBe('/')
  })

  it('affiche le menu vitrine et « Connexion » quand personne n’est connecté', () => {
    renderNavbar(null)

    expect(menuLinks()).toEqual(['Activités', 'Planning', 'Fermeture', 'Connexion'])
    expect(screen.queryByRole('button', { name: /Menu du profil/ })).toBeNull()
  })

  it('remplace « Connexion » par le bouton profil (initiales) une fois connecté', () => {
    renderNavbar(userWithRole('client'))

    expect(menuLinks()).toEqual(['Activités', 'Planning', 'Fermeture'])
    expect(profileButton().textContent).toContain('JD')
    expect(profileButton().getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it.each([
    ['client', ['Mon profil : Jane Doe', 'Mes séances', 'Mon espace', 'Abonnements', 'Mes abonnements', 'Reporter un abonnement', 'Déconnexion']],
    ['student', ['Mon profil : Jane Doe', 'Espace étudiant', 'Clients', 'Déconnexion']],
    ['admin', ['Mon profil : Jane Doe', 'Administration', 'Comptes', 'Certificats médicaux', "Reports d'abonnements", 'Clients', 'Générer le planning', 'Tarifs', 'Déconnexion']],
  ] as const)('le menu profil d’un %s contient ses liens', (role, expected) => {
    renderNavbar(userWithRole(role))

    expect(openProfileMenu()).toEqual(expected)
  })

  it.each([
    ['Mon profil : Jane Doe', 'client', '/profil'],
    ['Mon profil : Jane Doe', 'admin', '/profil'],
    ['Mes séances', 'client', '/mes-seances'],
    ['Mon espace', 'client', '/espace'],
    ['Reporter un abonnement', 'client', '/report-abonnement'],
    ['Espace étudiant', 'student', '/etudiant'],
    ['Clients', 'student', '/clients'],
    ['Administration', 'admin', '/admin'],
    ["Reports d'abonnements", 'admin', '/admin/reports'],
  ] as const)('« %s » (%s) mène à %s et ferme le menu', (label, role, path) => {
    const { router } = renderNavbar(userWithRole(role))
    openProfileMenu()

    fireEvent.click(screen.getByRole('menuitem', { name: label }))

    expect(router.state.location.pathname).toBe(path)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('ferme le menu profil sur Échap', () => {
    renderNavbar(userWithRole('client'))
    openProfileMenu()

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('« Connexion » mène à /login', () => {
    const { router } = renderNavbar(null)

    fireEvent.click(screen.getByRole('link', { name: 'Connexion' }))

    expect(router.state.location.pathname).toBe('/login')
  })

  it('« Déconnexion » déconnecte puis ramène à l’accueil', () => {
    const { router, onLogout } = renderNavbar(userWithRole('client'))
    openProfileMenu()

    fireEvent.click(screen.getByRole('menuitem', { name: 'Déconnexion' }))

    expect(onLogout).toHaveBeenCalledOnce()
    expect(router.state.location.pathname).toBe('/')
  })
})
