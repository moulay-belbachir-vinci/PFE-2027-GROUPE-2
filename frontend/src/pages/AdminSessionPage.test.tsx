import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '../services/apiClient'
import {
  cancelReservation,
  cancelSession,
  createReservationAsAdmin,
  getSessionParticipants,
} from '../services/reservations'
import { getClients } from '../services/users'
import { renderWithContext, userWithRole } from '../test/renderWithContext'
import type { UserAccount } from '../types/auth'
import type { Participant, Reservation } from '../types/reservation'
import type { SessionPlanning } from '../types/sessionType'
import AdminSessionPage from './AdminSessionPage'

// seuls les appels réseau sont simulés
vi.mock('../services/reservations')
vi.mock('../services/users')

const SESSION: SessionPlanning = {
  id: 's1',
  schedule_id: 'sc1',
  activity_id: 'a1',
  activity_name: 'Aquabike',
  start_datetime: '2099-01-10T18:30:00',
  end_datetime: '2099-01-10T19:15:00',
  capacity: 16,
  status: 'PLANNED',
}

const client = (id: string, first_name: string, last_name: string): UserAccount => ({
  id,
  first_name,
  last_name,
  email: `${first_name.toLowerCase()}@exemple.be`,
  birth_date: '1990-01-01',
  role: 'client',
})

const MARC = client('u1', 'Marc', 'Dupont')
const ELODIE = client('u2', 'Élodie', 'Martin')

/** Marc est déjà inscrit à la séance. */
const MARC_PARTICIPANT: Participant = {
  reservation_id: 'r1',
  user_id: MARC.id,
  first_name: MARC.first_name,
  last_name: MARC.last_name,
  email: MARC.email,
  with_subscription: true,
}

function renderPage(session = SESSION) {
  return renderWithContext([{ path: 'admin/seances/:sessionId', element: <AdminSessionPage /> }], {
    context: { user: userWithRole('admin'), sessions: [session] },
    initialPath: '/admin/seances/s1',
  })
}

/** Les noms affichés dans le tableau des inscrits, dans l'ordre. */
const shownNames = () =>
  screen
    .getAllByRole('row')
    .slice(1) // la première ligne est l'en-tête
    .map((row) => within(row).getAllByRole('cell')[0].firstElementChild?.textContent)

describe('AdminSessionPage', () => {
  beforeEach(() => {
    vi.mocked(getSessionParticipants).mockReset().mockResolvedValue([MARC_PARTICIPANT])
    vi.mocked(getClients).mockReset().mockResolvedValue([MARC, ELODIE])
    vi.mocked(createReservationAsAdmin).mockReset()
    vi.mocked(cancelReservation).mockReset()
    vi.mocked(cancelSession).mockReset()
  })

  it('affiche la séance et ses inscrits', async () => {
    renderPage()

    expect(await screen.findByText('Marc Dupont')).toBeTruthy()
    expect(screen.getByText('Aquabike')).toBeTruthy()
    expect(screen.getByText('De 18:30 à 19:15')).toBeTruthy()
    expect(screen.getByText('1 inscrit sur 16 places')).toBeTruthy()
    expect(getSessionParticipants).toHaveBeenCalledWith('s1')
  })

  it('ne propose d’inscrire que les clients pas encore inscrits', async () => {
    renderPage()
    await screen.findByText('Marc Dupont')

    fireEvent.click(screen.getByRole('combobox', { name: 'Client à inscrire' }))

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Élodie Martin'])
  })

  it('inscrit le client choisi (UC18)', async () => {
    const created: Reservation = {
      id: 'r2',
      user_id: ELODIE.id,
      session_id: 's1',
      with_subscription: false,
      status: 'CONFIRMED',
      created_at: '2026-01-01T10:00:00Z',
      activity_name: 'Aquabike',
      start_datetime: SESSION.start_datetime,
      end_datetime: SESSION.end_datetime,
    }
    vi.mocked(createReservationAsAdmin).mockResolvedValue(created)
    renderPage()
    await screen.findByText('Marc Dupont')

    fireEvent.click(screen.getByRole('button', { name: 'Inscrire' }))

    expect(await screen.findByText('Élodie Martin est inscrit à la séance.')).toBeTruthy()
    expect(createReservationAsAdmin).toHaveBeenCalledWith('u2', 's1', false)
    expect(shownNames()).toEqual(['Marc Dupont', 'Élodie Martin'])
    expect(screen.getByText('2 inscrits sur 16 places')).toBeTruthy()
    // plus personne à inscrire : le formulaire laisse la place à un message
    expect(screen.getByText('Tous les clients sont déjà inscrits à cette séance.')).toBeTruthy()
  })

  it('affiche la raison quand l’inscription est refusée', async () => {
    vi.mocked(createReservationAsAdmin).mockRejectedValue(new ApiError(400, 'bad_request', 'Cette séance est complète'))
    renderPage()
    await screen.findByText('Marc Dupont')

    fireEvent.click(screen.getByRole('button', { name: 'Inscrire' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Cette séance est complète.')
    expect(shownNames()).toEqual(['Marc Dupont'])
  })

  it('retire un inscrit (UC19)', async () => {
    vi.mocked(cancelReservation).mockResolvedValue({} as Reservation)
    renderPage()
    await screen.findByText('Marc Dupont')

    fireEvent.click(screen.getByRole('button', { name: 'Retirer Marc Dupont' }))

    expect(await screen.findByText('Marc Dupont est retiré de la séance.')).toBeTruthy()
    expect(cancelReservation).toHaveBeenCalledWith('r1')
    expect(screen.getByText('Aucun inscrit.')).toBeTruthy()
  })

  it('demande une confirmation avant d’annuler la séance (UC20)', async () => {
    renderPage()
    await screen.findByText('Marc Dupont')

    fireEvent.click(screen.getByRole('button', { name: 'Annuler la séance' }))
    fireEvent.click(screen.getByRole('button', { name: 'Non, la garder' }))

    expect(cancelSession).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Annuler la séance' })).toBeTruthy()
  })

  it('annule la séance après confirmation et recharge le planning (UC20)', async () => {
    vi.mocked(cancelSession).mockResolvedValue({ canceled_reservations: 1 })
    const { context } = renderPage()
    await screen.findByText('Marc Dupont')

    fireEvent.click(screen.getByRole('button', { name: 'Annuler la séance' }))
    fireEvent.click(screen.getByRole('button', { name: 'Oui, annuler la séance' }))

    expect(await screen.findByText('Séance annulée : 1 réservation annulée.')).toBeTruthy()
    expect(cancelSession).toHaveBeenCalledWith('s1')
    expect(context.refreshSessions).toHaveBeenCalled()
    expect(screen.getByText('Aucun inscrit.')).toBeTruthy()
  })

  it('ne permet plus rien sur une séance annulée', async () => {
    vi.mocked(getSessionParticipants).mockResolvedValue([])
    renderPage({ ...SESSION, status: 'CANCELED' })

    expect(await screen.findByText('Aucun inscrit.')).toBeTruthy()
    expect(screen.getByText(/Cette séance est annulée ou terminée/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Annuler la séance' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Inscrire' })).toBeNull()
  })

  it('affiche une erreur quand les inscrits ne peuvent pas être chargés', async () => {
    vi.mocked(getSessionParticipants).mockRejectedValue(new Error('réseau'))
    renderPage()

    expect((await screen.findByRole('alert')).textContent).toContain('Impossible de charger les inscrits')
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('affiche un message quand la séance n’existe pas', () => {
    renderWithContext([{ path: 'admin/seances/:sessionId', element: <AdminSessionPage /> }], {
      context: { user: userWithRole('admin'), sessions: [] },
      initialPath: '/admin/seances/inconnue',
    })

    expect(screen.getByRole('heading', { name: 'Séance introuvable' })).toBeTruthy()
  })
})
