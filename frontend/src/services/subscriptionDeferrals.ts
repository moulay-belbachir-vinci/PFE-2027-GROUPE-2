import type {
  DeferralDecision,
  DeferralRequestStatus,
  SubscriptionDeferral,
  SubscriptionDeferralInput,
  SubscriptionDeferralResponse,
  UpdateSubscriptionDeferralInput,
} from '../types/subscriptionDeferral';
import { apiFetch, apiFetchBlob } from './apiClient';

/** Taille maximale du certificat joint : 10 Mo. */
export const MAX_DEFERRAL_CERTIFICATE_SIZE = 10 * 1024 * 1024;

export const DEFERRAL_CERTIFICATE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export const DEFERRAL_CERTIFICATE_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.pdf',
] as const;

const ACCEPTED_TYPES_SET = new Set<string>(DEFERRAL_CERTIFICATE_TYPES);

/** Vérifie le format (JPG, PNG, WEBP, PDF) et la taille du certificat médical. */
export function validateDeferralCertificate(file: File | null): string {
  if (!file) return 'Veuillez joindre votre certificat médical.';

  const lowerName = file.name.toLowerCase();
  const hasValidType = file.type !== '' && ACCEPTED_TYPES_SET.has(file.type.toLowerCase());
  const hasValidExtension = DEFERRAL_CERTIFICATE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

  if (!hasValidType && !hasValidExtension) {
    return 'Formats acceptés : JPG, JPEG, PNG, WEBP ou PDF.';
  }
  if (file.size === 0) return 'Le fichier sélectionné est vide.';
  if (file.size > MAX_DEFERRAL_CERTIFICATE_SIZE) {
    return 'Le fichier dépasse la taille maximale de 10 Mo.';
  }
  return '';
}

/**
 * Calcule le nombre de jours calendrier inclusifs entre deux dates ISO ("AAAA-MM-JJ").
 * Renvoie `null` si l'une des dates est invalide ou si la fin précède le début.
 */
export function computeIncapacityDays(startDate: string, endDate: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return null;
  }
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);

  // Vérifie que la date existe réellement (ex. refuse 2026-02-31)
  const startCheck = new Date(startUtc);
  const endCheck = new Date(endUtc);
  if (
    startCheck.getUTCFullYear() !== sy ||
    startCheck.getUTCMonth() !== sm - 1 ||
    startCheck.getUTCDate() !== sd ||
    endCheck.getUTCFullYear() !== ey ||
    endCheck.getUTCMonth() !== em - 1 ||
    endCheck.getUTCDate() !== ed
  ) {
    return null;
  }

  if (endUtc < startUtc) return null;
  return Math.floor((endUtc - startUtc) / 86_400_000) + 1;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

function buildDeferralFormData(
  incapacityStartDate: string,
  incapacityEndDate: string,
  certificate?: File | null,
  comment?: string,
  subscriptionId?: string,
): FormData {
  const form = new FormData();
  if (subscriptionId !== undefined) {
    form.append('subscription_id', subscriptionId);
  }
  form.append('incapacity_start_date', incapacityStartDate);
  form.append('incapacity_end_date', incapacityEndDate);
  if (certificate) {
    form.append('file', certificate);
  }
  if (comment !== undefined) {
    const trimmed = comment.trim();
    if (trimmed || subscriptionId === undefined) {
      form.append('comment', trimmed);
    }
  }
  return form;
}

/**
 * POST /api/subscription-deferrals (multipart/form-data) :
 * soumet une demande de report d'abonnement avec certificat médical et dates d'incapacité.
 */
export function requestSubscriptionDeferral(
  input: SubscriptionDeferralInput,
): Promise<SubscriptionDeferralResponse> {
  const form = buildDeferralFormData(
    input.incapacityStartDate,
    input.incapacityEndDate,
    input.certificate,
    input.comment,
    input.subscriptionId,
  );

  return apiFetch<SubscriptionDeferralResponse>('/subscription-deferrals', {
    method: 'POST',
    body: form,
  });
}

/**
 * PUT /api/subscription-deferrals/:id (multipart/form-data) :
 * modifie dates, commentaire et/ou fichier d'une demande encore en attente (PENDING).
 */
export function updateSubscriptionDeferral(
  input: UpdateSubscriptionDeferralInput,
): Promise<SubscriptionDeferral> {
  const form = buildDeferralFormData(
    input.incapacityStartDate,
    input.incapacityEndDate,
    input.certificate,
    input.comment,
  );

  return apiFetch<SubscriptionDeferral>(`/subscription-deferrals/${input.id}`, {
    method: 'PUT',
    body: form,
  });
}

/** GET /api/subscription-deferrals/me (client) : ses propres demandes de report. */
export function getMySubscriptionDeferrals(): Promise<SubscriptionDeferral[]> {
  return apiFetch<SubscriptionDeferral[]>('/subscription-deferrals/me');
}

/** GET /api/subscription-deferrals (admin) : toutes les demandes ou filtrées par statut. */
export function getSubscriptionDeferrals(
  status?: DeferralRequestStatus,
): Promise<SubscriptionDeferral[]> {
  return apiFetch<SubscriptionDeferral[]>(
    status ? `/subscription-deferrals?status=${status}` : '/subscription-deferrals',
  );
}

/** GET /api/subscription-deferrals/:id/file (admin) : télécharge le certificat justificatif. */
export function getSubscriptionDeferralFile(id: string): Promise<Blob> {
  return apiFetchBlob(`/subscription-deferrals/${id}/file`);
}

/** PATCH /api/subscription-deferrals/:id (admin) : approuve ou refuse une demande. */
export function reviewSubscriptionDeferral(
  id: string,
  status: DeferralDecision,
): Promise<SubscriptionDeferral> {
  return apiFetch<SubscriptionDeferral>(`/subscription-deferrals/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}
