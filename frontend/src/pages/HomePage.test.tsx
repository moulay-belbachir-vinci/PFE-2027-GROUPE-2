import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithContext, userWithRole } from '../test/renderWithContext'
import HomePage from './HomePage'

const renderHome = (user = userWithRole('client')) =>
  renderWithContext([{ index: true, element: <HomePage /> }], { context: { user } })

describe('HomePage', () => {
  it('affiche la vitrine (hero, services, localisation) sans être connecté', () => {
    renderWithContext([{ index: true, element: <HomePage /> }])

    expect(screen.getByRole('heading', { level: 1, name: 'Kineline' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Kinésithérapie' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Votre centre de kinésithérapie sur Tubize' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Se connecter' }).getAttribute('href')).toBe('/login')
  })

  it('reste sur la vitrine quand on est connecté, avec un bandeau de bienvenue', () => {
    const { router } = renderHome()

    expect(router.state.location.pathname).toBe('/')
    expect(screen.getByText('Bonjour Jane,')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Se connecter' })).toBeNull()
  })

  it.each([
    ['client', 'Mes séances', '/mes-seances'],
    ['student', 'Espace étudiant', '/etudiant'],
    ['admin', 'Administration', '/admin'],
  ] as const)('propose à un %s un lien « %s » vers %s', (role, label, path) => {
    renderHome(userWithRole(role))

    const links = screen.getAllByRole('link', { name: label })
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) expect(link.getAttribute('href')).toBe(path)
  })
})
