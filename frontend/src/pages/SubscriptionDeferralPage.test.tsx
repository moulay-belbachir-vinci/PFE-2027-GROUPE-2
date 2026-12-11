import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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
      vi.fn(async (input) =>
        new Response(JSON.stringify(String(input) === '/api/subscriptions/me' ? [] : []), { status: 200 }),
      ),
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
      vi.fn(async (input) => {
        if (String(input) === '/api/subscriptions/me') {
          return new Response(JSON.stringify([activeSub]), { status: 200 });
        }
        return new Response(JSON.stringify([]), { status: 200 });
      }),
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

  it('n’accepte que les abonnements actifs (ignore pending_activation) et affiche l’historique', async () => {
    const pendingSub: Subscription = {
      ...activeSub,
      id: 'sub-pending',
      status: 'pending_activation',
      start_date: null,
      end_date: null,
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input) => {
        const url = String(input);
        if (url === '/api/subscriptions/me') {
          return new Response(JSON.stringify([pendingSub]), { status: 200 });
        }
        if (url === '/api/subscription-deferrals/me') {
          return new Response(
            JSON.stringify([
              {
                id: 'def-1',
                subscription_id: 'sub-1',
                user_id: 'u1',
                incapacity_start_date: '2026-12-01',
                incapacity_end_date: '2026-12-05',
                incapacity_days: 5,
                comment: null,
                file_name: 'certif.pdf',
                content_type: 'application/pdf',
                size_bytes: 1200,
                status: 'APPROVED',
                reviewed_by: 'admin-1',
                reviewed_at: '2026-12-06T10:00:00Z',
                created_at: '2026-12-05T10:00:00Z',
                first_name: 'Jane',
                last_name: 'Doe',
                email: 'jane@kineline.be',
                activity_name: 'Aquagym',
                formula_description: '10 séances',
                subscription_start_date: '2026-11-01',
                subscription_end_date: '2027-01-29',
                subscription_status: 'active',
              },
            ]),
            { status: 200 },
          );
        }
        return new Response(null, { status: 404 });
      }),
    );

    renderPage();

    expect(await screen.findByText('Aucun abonnement éligible')).toBeTruthy();
    const table = await screen.findByRole('table', { name: 'Mes demandes de report' });
    expect(within(table).getByText('Approuvée')).toBeTruthy();
    expect(within(table).getAllByText('certif.pdf').length).toBeGreaterThan(0);
    expect(within(table).queryByRole('button', { name: /Modifier/ })).toBeNull();
  });

  it('permet au client de modifier une demande PENDING (dates sans fichier ou nouveau fichier)', async () => {
    const pendingDeferral = {
      id: 'def-pending',
      subscription_id: 'sub-1',
      user_id: 'u1',
      incapacity_start_date: '2026-12-10',
      incapacity_end_date: '2026-12-15',
      incapacity_days: 6,
      comment: 'Ancien commentaire',
      file_name: 'ancien.pdf',
      content_type: 'application/pdf',
      size_bytes: 1000,
      status: 'PENDING',
      reviewed_by: null,
      reviewed_at: null,
      created_at: '2026-12-10T09:00:00Z',
      first_name: 'Jane',
      last_name: 'Doe',
      email: 'jane@kineline.be',
      activity_name: 'Aquagym',
      formula_description: '10 séances (15 semaines)',
      subscription_start_date: '2026-11-01',
      subscription_end_date: '2027-01-24',
      subscription_status: 'active',
    };

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (url === '/api/subscriptions/me') {
        return new Response(JSON.stringify([activeSub]), { status: 200 });
      }
      if (url === '/api/subscription-deferrals/me') {
        return new Response(JSON.stringify([pendingDeferral]), { status: 200 });
      }
      if (url === '/api/subscription-deferrals/def-pending' && init?.method === 'PUT') {
        return new Response(
          JSON.stringify({
            ...pendingDeferral,
            incapacity_start_date: '2026-12-11',
            incapacity_end_date: '2026-12-20',
            incapacity_days: 10,
            comment: 'Nouveau commentaire',
            file_name: 'nouveau.pdf',
          }),
          { status: 200 },
        );
      }
      return new Response(null, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPage();

    const table = await screen.findByRole('table', { name: 'Mes demandes de report' });
    fireEvent.click(within(table).getByRole('button', { name: 'Modifier la demande du 10/12/2026 au 15/12/2026' }));

    expect(screen.getByText('Modification de la demande en attente')).toBeTruthy();
    expect(screen.getByText(/Certificat actuel :/)).toBeTruthy();
    expect(screen.getAllByText('ancien.pdf').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('Date de début d’incapacité'), {
      target: { value: '2026-12-11' },
    });
    fireEvent.change(screen.getByLabelText('Date de fin d’incapacité'), {
      target: { value: '2026-12-20' },
    });
    fireEvent.change(screen.getByLabelText('Précisions complémentaires (optionnel)'), {
      target: { value: 'Nouveau commentaire' },
    });

    const newPdf = new File(['%PDF-1.7'], 'nouveau.pdf', { type: 'application/pdf' });
    fireEvent.change(
      screen.getByLabelText('Certificat médical (JPG, PNG, WEBP ou PDF — 10 Mo max)'),
      { target: { files: [newPdf] } },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(await screen.findByText('Demande de report mise à jour')).toBeTruthy();
    expect(screen.getByText(/Du 11\/12\/2026 au 20\/12\/2026 \(10 jours\)/)).toBeTruthy();

    const putCall = fetchMock.mock.calls.find(
      ([u, i]) => String(u) === '/api/subscription-deferrals/def-pending' && i?.method === 'PUT',
    );
    expect(putCall).toBeTruthy();
    const sentForm = putCall![1]!.body as FormData;
    expect(sentForm.get('incapacity_start_date')).toBe('2026-12-11');
    expect(sentForm.get('incapacity_end_date')).toBe('2026-12-20');
    expect(sentForm.get('comment')).toBe('Nouveau commentaire');
    expect((sentForm.get('file') as File).name).toBe('nouveau.pdf');
  });

  it('permet de modifier uniquement les dates sans joindre un nouveau fichier et d’annuler', async () => {
    const pendingDeferral = {
      id: 'def-pending',
      subscription_id: 'sub-1',
      user_id: 'u1',
      incapacity_start_date: '2026-12-10',
      incapacity_end_date: '2026-12-15',
      incapacity_days: 6,
      comment: null,
      file_name: 'ancien.pdf',
      content_type: 'application/pdf',
      size_bytes: 1000,
      status: 'PENDING',
      reviewed_by: null,
      reviewed_at: null,
      created_at: '2026-12-10T09:00:00Z',
      first_name: 'Jane',
      last_name: 'Doe',
      email: 'jane@kineline.be',
      activity_name: 'Aquagym',
      formula_description: '10 séances (15 semaines)',
      subscription_start_date: '2026-11-01',
      subscription_end_date: '2027-01-24',
      subscription_status: 'active',
    };

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      if (url === '/api/subscriptions/me') {
        return new Response(JSON.stringify([activeSub]), { status: 200 });
      }
      if (url === '/api/subscription-deferrals/me') {
        return new Response(JSON.stringify([pendingDeferral]), { status: 200 });
      }
      if (url === '/api/subscription-deferrals/def-pending' && init?.method === 'PUT') {
        return new Response(
          JSON.stringify({
            ...pendingDeferral,
            incapacity_end_date: '2026-12-18',
            incapacity_days: 9,
          }),
          { status: 200 },
        );
      }
      return new Response(null, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Modifier la demande en cours' }));
    expect(screen.getByText('Modification de la demande en attente')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Annuler la modification' }));
    expect(screen.queryByText('Modification de la demande en attente')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Modifier la demande en cours' }));
    fireEvent.change(screen.getByLabelText('Date de fin d’incapacité'), {
      target: { value: '2026-12-18' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    expect(await screen.findByText('Demande de report mise à jour')).toBeTruthy();
    const putCall = fetchMock.mock.calls.find(
      ([u, i]) => String(u) === '/api/subscription-deferrals/def-pending' && i?.method === 'PUT',
    );
    const sentForm = putCall![1]!.body as FormData;
    expect(sentForm.get('file')).toBeNull();
  });
});
