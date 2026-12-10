import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { certificate } from '../test/certificateFixture'
import { mockFetch } from '../test/mockFetch'
import type { Reservation } from '../types/reservation'
import CertificateUploadForm from './CertificateUploadForm'

const reservation: Reservation = {
  id: 'r1',
  user_id: 'u1',
  session_id: 's1',
  with_subscription: true,
  status: 'CONFIRMED',
  created_at: '2026-12-01T10:00:00Z',
  activity_name: 'Aquabike',
  start_datetime: '2026-12-10T18:30:00',
  end_datetime: '2026-12-10T19:15:00',
}

const pdf = (size = 10) => new File(['%'.repeat(size)], 'certif.pdf', { type: 'application/pdf' })

const renderForm = () => {
  const onUploaded = vi.fn()
  const onClose = vi.fn()
  render(<CertificateUploadForm reservation={reservation} onUploaded={onUploaded} onClose={onClose} />)
  const input = screen.getByLabelText(/^Certificat/)
  const choose = (file: File) => fireEvent.change(input, { target: { files: [file] } })
  const send = () => fireEvent.click(screen.getByRole('button', { name: 'Envoyer le certificat' }))
  return { onUploaded, onClose, choose, send }
}

describe('CertificateUploadForm', () => {
  it('rappelle la séance et que le crédit sera rendu', () => {
    renderForm()
    expect(screen.getByRole('heading', { name: 'Justifier mon absence' })).toBeTruthy()
    expect(screen.getByText(/Aquabike du/)).toBeTruthy()
    expect(screen.getByText(/rendue à votre abonnement/)).toBeTruthy()
  })

  it('demande un fichier avant d’envoyer', () => {
    const fetchMock = mockFetch(201, certificate())
    const { send } = renderForm()

    send()

    expect(screen.getByRole('alert').textContent).toBe('Choisissez un fichier.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('refuse un format non accepté sans appeler le backend', () => {
    const fetchMock = mockFetch(201, certificate())
    const { choose, send } = renderForm()

    choose(new File(['x'], 'note.docx', { type: 'application/msword' }))
    send()

    expect(screen.getByRole('alert').textContent).toBe('Formats acceptés : PDF, JPEG ou PNG.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('refuse un fichier de plus de 5 Mo', () => {
    mockFetch(201, certificate())
    const { choose, send } = renderForm()

    choose(pdf(5 * 1024 * 1024 + 1))
    send()

    expect(screen.getByRole('alert').textContent).toBe('Le fichier dépasse 5 Mo.')
  })

  it('envoie le fichier et prévient la page', async () => {
    const created = certificate()
    const fetchMock = mockFetch(201, created)
    const { choose, send, onUploaded } = renderForm()

    choose(pdf())
    send()

    await vi.waitFor(() => expect(onUploaded).toHaveBeenCalledWith(created))
    const body = fetchMock.mock.calls[0][1]?.body as FormData
    expect(body.get('reservation_id')).toBe('r1')
  })

  it('affiche la raison donnée par le backend', async () => {
    mockFetch(409, { code: 'conflict', message: 'Un certificat a déjà été déposé pour cette réservation' })
    const { choose, send, onUploaded } = renderForm()

    choose(pdf())
    send()

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Un certificat a déjà été déposé pour cette réservation.',
    )
    expect(onUploaded).not.toHaveBeenCalled()
  })

  it('se ferme avec le bouton Fermer', () => {
    const { onClose } = renderForm()
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    expect(onClose).toHaveBeenCalled()
  })
})
