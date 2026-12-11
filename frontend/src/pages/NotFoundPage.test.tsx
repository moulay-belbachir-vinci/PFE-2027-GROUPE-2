import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithContext } from '../test/renderWithContext'
import NotFoundPage from './NotFoundPage'

// mêmes routes que main.tsx : une page connue + la route "*" pour tout le reste
const renderAt = (path: string) =>
  renderWithContext(
    [
      { index: true, element: <p>Accueil</p> },
      { path: '*', element: <NotFoundPage /> },
    ],
    { initialPath: path },
  )

describe('NotFoundPage', () => {
  it('s’affiche pour une URL inconnue, même imbriquée', () => {
    renderAt('/admin/nimporte/quoi')

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Page introuvable')
    expect(screen.getByText('404')).toBeTruthy()
  })

  it('ramène à l’accueil', () => {
    const { router } = renderAt('/lien-invalide')

    fireEvent.click(screen.getByRole('link', { name: /Retour à l'accueil/ }))

    expect(router.state.location.pathname).toBe('/')
    expect(screen.getByText('Accueil')).toBeTruthy()
  })
})
