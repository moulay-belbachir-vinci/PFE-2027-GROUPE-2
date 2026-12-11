import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  computeIncapacityDays,
  formatFileSize,
  getMySubscriptionDeferrals,
  getSubscriptionDeferralFile,
  getSubscriptionDeferrals,
  MAX_DEFERRAL_CERTIFICATE_SIZE,
  requestSubscriptionDeferral,
  reviewSubscriptionDeferral,
  updateSubscriptionDeferral,
  validateDeferralCertificate,
} from './subscriptionDeferrals';

describe('subscriptionDeferrals helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['certificat.jpg', 'image/jpeg'],
    ['certificat.jpeg', 'image/jpeg'],
    ['certificat.png', 'image/png'],
    ['certificat.webp', 'image/webp'],
    ['certificat.pdf', 'application/pdf'],
    ['scan.webp', ''],
  ])('accepte le fichier valide %s (%s)', (name, type) => {
    const file = new File(['contenu'], name, { type });
    expect(validateDeferralCertificate(file)).toBe('');
  });

  it('refuse un fichier absent, vide, trop grand ou au mauvais format', () => {
    expect(validateDeferralCertificate(null)).toBe('Veuillez joindre votre certificat médical.');

    const badFormat = new File(['abc'], 'notes.txt', { type: 'text/plain' });
    expect(validateDeferralCertificate(badFormat)).toBe(
      'Formats acceptés : JPG, JPEG, PNG, WEBP ou PDF.',
    );

    const empty = new File([], 'certificat.pdf', { type: 'application/pdf' });
    expect(validateDeferralCertificate(empty)).toBe('Le fichier sélectionné est vide.');

    const oversized = new File(['x'], 'grand.jpg', { type: 'image/jpeg' });
    Object.defineProperty(oversized, 'size', { value: MAX_DEFERRAL_CERTIFICATE_SIZE + 1 });
    expect(validateDeferralCertificate(oversized)).toBe(
      'Le fichier dépasse la taille maximale de 10 Mo.',
    );
  });

  it('calcule correctement la durée inclusive d’incapacité', () => {
    expect(computeIncapacityDays('2026-12-10', '2026-12-10')).toBe(1);
    expect(computeIncapacityDays('2026-12-10', '2026-12-24')).toBe(15);
    expect(computeIncapacityDays('2026-12-24', '2026-12-10')).toBeNull();
    expect(computeIncapacityDays('2026-02-31', '2026-03-05')).toBeNull();
  });

  it('formate les tailles de fichiers', () => {
    expect(formatFileSize(512)).toBe('512 o');
    expect(formatFileSize(2048)).toBe('2 Ko');
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2,5 Mo');
  });

  it('envoie la demande en multipart FormData sur /api/subscription-deferrals', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          id: 'def-1',
          subscription_id: 'sub-1',
          incapacity_start_date: '2026-12-10',
          incapacity_end_date: '2026-12-20',
          file_name: 'certif.webp',
          status: 'PENDING',
          created_at: '2026-12-10T01:00:00Z',
        }),
        { status: 201 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const file = new File(['webp-bytes'], 'certif.webp', { type: 'image/webp' });
    const res = await requestSubscriptionDeferral({
      subscriptionId: 'sub-1',
      incapacityStartDate: '2026-12-10',
      incapacityEndDate: '2026-12-20',
      certificate: file,
      comment: 'Entorse cheville',
    });

    expect(res.id).toBe('def-1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/subscription-deferrals');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBeInstanceOf(FormData);
    const sentForm = init?.body as FormData;
    expect(sentForm.get('subscription_id')).toBe('sub-1');
    expect(sentForm.get('incapacity_start_date')).toBe('2026-12-10');
    expect(sentForm.get('incapacity_end_date')).toBe('2026-12-20');
    expect(sentForm.get('comment')).toBe('Entorse cheville');
    expect((sentForm.get('file') as File).name).toBe('certif.webp');
  });

  it('appelle les routes de consultation et de validation admin', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.endsWith('/file')) {
        return new Response(new Blob(['pdf']), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    await getMySubscriptionDeferrals();
    expect(fetchMock.mock.calls[0][0]).toBe('/api/subscription-deferrals/me');

    await getSubscriptionDeferrals('PENDING');
    expect(fetchMock.mock.calls[1][0]).toBe('/api/subscription-deferrals?status=PENDING');

    await getSubscriptionDeferralFile('def-1');
    expect(fetchMock.mock.calls[2][0]).toBe('/api/subscription-deferrals/def-1/file');

    await reviewSubscriptionDeferral('def-1', 'APPROVED');
    expect(fetchMock.mock.calls[3][0]).toBe('/api/subscription-deferrals/def-1');
    expect(fetchMock.mock.calls[3][1]?.method).toBe('PATCH');
    expect(JSON.parse(fetchMock.mock.calls[3][1]?.body as string)).toEqual({ status: 'APPROVED' });

    await updateSubscriptionDeferral({
      id: 'def-1',
      incapacityStartDate: '2026-12-11',
      incapacityEndDate: '2026-12-22',
      comment: 'Dates corrigées',
    });
    expect(fetchMock.mock.calls[4][0]).toBe('/api/subscription-deferrals/def-1');
    expect(fetchMock.mock.calls[4][1]?.method).toBe('PUT');
    const updatedForm = fetchMock.mock.calls[4][1]?.body as FormData;
    expect(updatedForm.get('incapacity_start_date')).toBe('2026-12-11');
    expect(updatedForm.get('incapacity_end_date')).toBe('2026-12-22');
    expect(updatedForm.get('comment')).toBe('Dates corrigées');
    expect(updatedForm.get('file')).toBeNull();
  });
});
