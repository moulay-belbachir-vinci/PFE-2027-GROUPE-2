import { useCallback, useEffect, useRef, useState } from 'react';

import {
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  NOTIFICATIONS_UPDATED_EVENT,
} from '../services/notifications';
import type { Notification } from '../types/notification';

interface Props {
  userId: string;
}

const POLL_INTERVAL_MS = 30_000;

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('fr-BE', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

export function NotificationBell({ userId }: Props) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getNotifications();
      setNotifications(Array.isArray(data) ? data : []);
    } catch {
      // Ne bloque pas la barre de navigation si l'API ou le réseau échoue
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setNotifications([]);
    void loadNotifications();

    const intervalId = window.setInterval(() => {
      void loadNotifications();
    }, POLL_INTERVAL_MS);

    const handleExternalRefresh = () => {
      void loadNotifications();
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleExternalRefresh);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleExternalRefresh);
    };
  }, [userId, loadNotifications]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      void loadNotifications();
    }
  };

  const handleMarkAsRead = async (id: string) => {
    try {
      const updated = await markNotificationAsRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch {
      // Ignore en cas d'erreur réseau
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // Ignore en cas d'erreur réseau
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        aria-expanded={open}
        aria-haspopup="true"
        className="relative inline-flex h-9.5 w-9.5 cursor-pointer items-center justify-center border-2 border-kl-teal bg-transparent text-kl-teal transition-colors duration-200 hover:bg-kl-teal hover:text-white"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>

        {unreadCount > 0 && (
          <span
            data-testid="notification-badge"
            className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center bg-kl-lime px-1 text-[11px] leading-none font-extrabold text-kl-teal"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Liste des notifications"
          className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] border-t-3 border-kl-lime bg-white shadow-xl sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-kl-grey-200 px-4 py-3">
            <span className="text-xs font-extrabold tracking-wide text-kl-teal uppercase">
              Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-kl-teal underline hover:text-kl-teal-dark"
              >
                Tout marquer comme lu
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading && notifications.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-kl-grey-500">
                Chargement...
              </p>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-kl-grey-500">
                Aucune notification pour le moment.
              </p>
            ) : (
              <ul className="m-0 list-none divide-y divide-kl-grey-200 p-0">
                {notifications.map((notif) => (
                  <li
                    key={notif.id}
                    className={notif.is_read ? 'bg-white px-4 py-3' : 'bg-kl-grey-100 px-4 py-3'}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {!notif.is_read && (
                          <span
                            className="inline-block h-2 w-2 shrink-0 bg-kl-lime-strong"
                            aria-label="Non lue"
                          />
                        )}
                        <p className="m-0 text-sm font-bold text-kl-teal">{notif.title}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-kl-grey-500">
                        {formatTimestamp(notif.created_at)}
                      </span>
                    </div>

                    <p className="mt-1 mb-0 text-sm leading-snug text-kl-grey-900">
                      {notif.message}
                    </p>

                    {!notif.is_read && (
                      <button
                        type="button"
                        onClick={() => void handleMarkAsRead(notif.id)}
                        className="mt-2 cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-kl-teal underline hover:text-kl-teal-dark"
                      >
                        Marquer comme lu
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
