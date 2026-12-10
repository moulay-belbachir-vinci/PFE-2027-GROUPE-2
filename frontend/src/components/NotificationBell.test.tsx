import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Notification } from '../types/notification';
import { NotificationBell } from './NotificationBell';

const sampleNotifications: Notification[] = [
  {
    id: 'notif-1',
    user_id: 'user-1',
    title: 'Réservation confirmée',
    message: 'Votre réservation pour le cours Aquabike du 10/02/2027 (18:30 - 19:15) est confirmée.',
    is_read: false,
    created_at: '2027-02-01T10:00:00Z',
  },
  {
    id: 'notif-2',
    user_id: 'user-1',
    title: 'Séance annulée',
    message: 'La séance de Aquagym du 08/02/2027 (10:00 - 10:45) a été annulée.',
    is_read: true,
    created_at: '2027-01-30T09:00:00Z',
  },
];

describe('NotificationBell', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('affiche le badge non lu et liste les notifications au clic', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(sampleNotifications), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(<NotificationBell userId="user-1" />);

    await waitFor(() => {
      expect(screen.getByTestId('notification-badge').textContent).toBe('1');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

    expect(screen.getByRole('region', { name: 'Liste des notifications' })).toBeTruthy();
    expect(screen.getByText('Réservation confirmée')).toBeTruthy();
    expect(
      screen.getByText(
        'Votre réservation pour le cours Aquabike du 10/02/2027 (18:30 - 19:15) est confirmée.',
      ),
    ).toBeTruthy();
  });

  it('marque une notification comme lue', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify(sampleNotifications), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(sampleNotifications), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...sampleNotifications[0], is_read: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    render(<NotificationBell userId="user-1" />);
    await waitFor(() => expect(screen.getByTestId('notification-badge')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    fireEvent.click(screen.getByRole('button', { name: 'Marquer comme lu' }));

    await waitFor(() => {
      expect(screen.queryByTestId('notification-badge')).toBeNull();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/notifications/notif-1/read',
      expect.objectContaining({ method: 'PATCH' }),
    );
  });

  it('marque toutes les notifications comme lues', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify(sampleNotifications), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(sampleNotifications), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ updated: 1 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    render(<NotificationBell userId="user-1" />);
    await waitFor(() => expect(screen.getByTestId('notification-badge')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tout marquer comme lu' }));

    await waitFor(() => {
      expect(screen.queryByTestId('notification-badge')).toBeNull();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/notifications/read-all',
      expect.objectContaining({ method: 'PATCH' }),
    );
  });

  it("affiche un message vide lorsqu'il n'y a aucune notification", async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(<NotificationBell userId="user-1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

    await waitFor(() => {
      expect(screen.getByText('Aucune notification pour le moment.')).toBeTruthy();
    });
  });
});
