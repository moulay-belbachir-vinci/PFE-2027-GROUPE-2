import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithContext, userWithRole } from '../test/renderWithContext';
import type { ActivitySchedule } from '../types/scheduleType';
import type { Subscription } from '../types/subscription';
import SubscriptionDeferralPage from './SubscriptionDeferralPage';

const activities: ActivitySchedule[] = [
  { activity_id: 'aquagym', activity_name: 'Aquagym', schedules: [] },
  { activity_id: 'aquabike', activity_name: 'Aquabike', schedules: [] },
];

const activeSub: Subscription = {
  id: 'sub-1',
  user_id: 'u1',
  formula_id: 'f1',
  activity_id: 'aquagym',
  price_paid_cents: 10500,
  remaining_sessions: 7,
  start_date: '2026-11-01',
  end_date: '2027-01-24',
  status: 'active',
  created_at: '2026-11-01T10:00:00Z',
  activity_name: 'Aquagym',
  formula_description: '10 séances (15 semaines)',
};

const renderPage = () =>
  renderWithContext([{ path: 'report-abonnement', element: <SubscriptionDeferralPage /> }], {
    context: { user: userWithRole('client'), activities },
    initialPath: '/report-abonnement',
  });

describe('SubscriptionDeferralPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("affiche un état vide quand le client n'a aucun abonnement actif", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify([]), { status: 200 })),
    );
    renderPage();

    expect(await screen.findByText('Aucun abonnement éligible')).toBeTruthy();
  });

  it('calcule les jours d’incapacité, valide les formats (.webp/.jpg/.pdf) et soumet la demande', async () => {
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:preview'),
      revokeObjectURL: vi.fn(),
    });

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url === '/api/subscriptions/me') {
        return new Response(JSON.stringify([activeSub]), { status: 200 });
      }
      if (url === '/api/subscription-deferrals') {
        return new Response(
          JSON.stringify({
            id: 'def-1',
            subscription_id: 'sub-1',
            incapacity_start_date: '2026-12-10',
            incapacity_end_date: '2026-12-19',
            file_name: 'certificat.webp',
            status: 'PENDING',
            created_at: '2026-12-10T01:55:00Z',
          }),
          { status: 201 },
        );
      }
      return new Response(null, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPage();

    const startInput = await screen.findByLabelText('Date de début d’incapacité');
    const endInput = screen.getByLabelText('Date de fin d’incapacité');
    fireEvent.change(startInput, { target: { value: '2026-12-10' } });
    fireEvent.change(endInput, { target: { value: '2026-12-19' } });

    expect(screen.getByTestId('incapacity-duration').textContent).toContain('10 jours');

    const fileInput = screen.getByLabelText(
      'Certificat médical (JPG, PNG, WEBP ou PDF — 10 Mo max)',
    );
    const webpFile = new File(['webp-data'], 'certificat.webp', { type: 'image/webp' });
    fireEvent.change(fileInput, { target: { files: [webpFile] } });

    expect(screen.getByText('certificat.webp')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Envoyer ma demande de report' }));

    expect(await screen.findByText('Demande de report enregistrée')).toBeTruthy();
    expect(screen.getByText(/Du 10\/12\/2026 au 19\/12\/2026 \(10 jours\)/)).toBeTruthy();
  });

  it('refuse une date de fin antérieure au début et un mauvais format de certificat', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify([activeSub]), { status: 200 })),
    );
    renderPage();

    fireEvent.change(await screen.findByLabelText('Date de début d’incapacité'), {
      target: { value: '2026-12-20' },
    });
    fireEvent.change(screen.getByLabelText('Date de fin d’incapacité'), {
      target: { value: '2026-12-10' },
    });

    const badFile = new File(['oops'], 'virus.exe', { type: 'application/octet-stream' });
    fireEvent.change(
      screen.getByLabelText('Certificat médical (JPG, PNG, WEBP ou PDF — 10 Mo max)'),
      { target: { files: [badFile] } },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Envoyer ma demande de report' }));

    await waitFor(() => {
      expect(
        screen.getByText('La date de fin doit être postérieure ou égale à la date de début.'),
      ).toBeTruthy();
      expect(screen.getByText('Formats acceptés : JPG, JPEG, PNG, WEBP ou PDF.')).toBeTruthy();
    });
  });
});
