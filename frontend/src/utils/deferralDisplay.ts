import type { DeferralRequestStatus } from '../types/subscriptionDeferral'
import { formatDate } from './subscriptionDisplay'

export const DEFERRAL_STATUS_META: Record<
  DeferralRequestStatus,
  { label: string; className: string }
> = {
  PENDING: { label: 'À vérifier', className: 'font-semibold text-kl-grey-900' },
  APPROVED: { label: 'Approuvée', className: 'font-semibold text-kl-teal' },
  REJECTED: { label: 'Refusée', className: 'font-semibold text-red-700' },
}

export const formatDeferralSentAt = (iso: string) =>
  new Date(iso).toLocaleString('fr-BE', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

export const formatDeferralPeriod = (startDate: string, endDate: string, days?: number) => {
  const base = `Du ${formatDate(startDate)} au ${formatDate(endDate)}`
  if (days === undefined) return base
  return `${base} (${days} jour${days > 1 ? 's' : ''})`
}
