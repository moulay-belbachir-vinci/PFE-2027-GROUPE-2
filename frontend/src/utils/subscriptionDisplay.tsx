import type { Subscription } from '../types/subscription'

export const formatDate = (isoDate: string) => isoDate.split('-').reverse().join('/')

export const formatPrice = (cents: number) =>
  (cents / 100).toLocaleString('fr-BE', { style: 'currency', currency: 'EUR' })

export const formatValidity = (s: Subscription) =>
  s.start_date && s.end_date ? `du ${formatDate(s.start_date)} au ${formatDate(s.end_date)}` : '—'

export function statusLabel(subscription: Subscription, today: string) {
  if (subscription.status === 'pending_activation') {
    return <span className="font-semibold text-kl-teal">En attente : démarre quand l’abonnement en cours est fini</span>
  }
  if (subscription.status === 'ended') return <span className="font-semibold text-gray-500">Terminé</span>
  if (subscription.remaining_sessions === 0) return <span className="font-semibold text-red-700">Épuisé</span>
  if (subscription.end_date !== null && subscription.end_date < today) {
    return <span className="font-semibold text-red-700">Expiré</span>
  }
  return <span className="font-semibold text-kl-teal">Actif</span>
}