import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { Modal } from './Modal'

const renderModal = (open: boolean, onClose = vi.fn()) => {
  render(
    <Modal open={open} onClose={onClose} title="Ma popup" description="Un texte">
      <p>Contenu</p>
    </Modal>,
  )
  return onClose
}

describe('Modal', () => {
  it("n'affiche rien quand elle est fermée", () => {
    renderModal(false)

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('affiche une popup nommée par son titre, avec le focus dedans', () => {
    renderModal(true)

    const dialog = screen.getByRole('dialog', { name: 'Ma popup' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(screen.getByText('Contenu')).toBeTruthy()
    expect(document.activeElement).toBe(dialog)
  })

  it('se ferme avec la croix, la touche Échap ou un clic à côté', () => {
    const onClose = renderModal(true)

    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    // le fond est le parent du panneau
    fireEvent.mouseDown(screen.getByRole('dialog').parentElement!)
    expect(onClose).toHaveBeenCalledTimes(3)
  })

  it('ne se ferme pas quand on clique dans le panneau', () => {
    const onClose = renderModal(true)

    fireEvent.mouseDown(screen.getByText('Contenu'))
    expect(onClose).not.toHaveBeenCalled()
  })
})
