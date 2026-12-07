import { apiFetch } from './apiClient';
import type { Notification } from '../types/notification';

const NOTIFICATIONS_UPDATED_EVENT = 'kineline:notifications-updated';

export function getNotifications(): Promise<Notification[]> {
  return apiFetch<Notification[]>('/notifications');
}

export function markNotificationAsRead(id: string): Promise<Notification> {
  return apiFetch<Notification>(`/notifications/${id}/read`, { method: 'PATCH' });
}

export function markAllNotificationsAsRead(): Promise<{ updated: number }> {
  return apiFetch<{ updated: number }>('/notifications/read-all', { method: 'PATCH' });
}

export function triggerNotificationsRefresh(): void {
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT));
}

export { NOTIFICATIONS_UPDATED_EVENT };
