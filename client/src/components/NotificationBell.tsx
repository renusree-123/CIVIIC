import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
  ApiError,
  fetchNotificationsRequest,
  markAllNotificationsReadRequest,
  markNotificationReadRequest,
  subscribeToNotificationsStream,
} from '../services/api';
import type { UserRole } from '../types/auth';
import type { PaginationMeta } from '../types/issues';
import type { NotificationItem } from '../types/notifications';
import { formatDateTime } from '../utils/formatters';
import { Button } from './Button';
import { ErrorMessage } from './ErrorMessage';
import { LoadingIndicator } from './LoadingIndicator';

const PAGE_LIMIT = 10;
const INITIAL_RECONNECT_DELAY_MS = 2_000;
const MAX_RECONNECT_DELAY_MS = 30_000;

function getIssueRouteForRole(role: UserRole, issueId: string): string {
  if (role === 'admin') return `/admin/issues/${issueId}`;
  if (role === 'department_staff') return `/staff/issues/${issueId}`;
  return `/issues/${issueId}`;
}

function mergeUniqueNotifications(
  incoming: NotificationItem[],
  existing: NotificationItem[],
): NotificationItem[] {
  const seen = new Set<string>();
  const merged: NotificationItem[] = [];

  for (const item of [...incoming, ...existing]) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }

  return merged;
}

export function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const unreadOnlyRef = useRef(false);

  const [isOpen, setIsOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 0,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    unreadOnlyRef.current = unreadOnly;
  }, [unreadOnly]);

  const loadNotifications = useCallback(
    async (options?: { page?: number; append?: boolean; silent?: boolean }) => {
      const targetPage = options?.page ?? 1;
      const append = options?.append ?? false;
      const silent = options?.silent ?? false;

      if (!silent) {
        if (append) {
          setIsLoadingMore(true);
        } else {
          setIsLoading(true);
        }
        setError(null);
      }

      try {
        const res = await fetchNotificationsRequest({
          page: targetPage,
          limit: PAGE_LIMIT,
          unreadOnly,
        });
        const items = res.notifications ?? [];
        setNotifications((prev) =>
          append ? mergeUniqueNotifications(prev, items) : items,
        );
        setUnreadCount(res.unreadCount ?? 0);
        if (res.pagination) {
          setPagination(res.pagination);
        }
      } catch (err) {
        if (!silent) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load notifications.',
          );
        }
      } finally {
        if (!silent) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    [unreadOnly],
  );

  // Initial fetch when authenticated or when unreadOnly filter changes
  useEffect(() => {
    if (!user) return;
    void loadNotifications({ page: 1, silent: !isOpen });
  }, [user, unreadOnly, isOpen, loadNotifications]);

  // Real-time SSE connection with automatic reconnect, visibility handling, and cleanup
  useEffect(() => {
    if (!user) return;

    let isDisposed = false;
    let activeController: AbortController | null = null;
    let reconnectTimer: number | null = null;
    let reconnectDelay = INITIAL_RECONNECT_DELAY_MS;
    let hasConnectedOnce = false;

    const clearReconnectTimer = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const closeActiveStream = () => {
      if (activeController) {
        activeController.abort();
        activeController = null;
      }
    };

    const connectStream = async () => {
      if (isDisposed || activeController) return;
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden'
      ) {
        return;
      }

      const controller = new AbortController();
      activeController = controller;

      try {
        await subscribeToNotificationsStream({
          signal: controller.signal,
          onConnected: () => {
            reconnectDelay = INITIAL_RECONNECT_DELAY_MS;
            if (hasConnectedOnce) {
              void loadNotifications({ page: 1, silent: true });
            }
            hasConnectedOnce = true;
          },
          onNotification: ({ notification, unreadCount: nextUnreadCount }) => {
            setUnreadCount(nextUnreadCount);
            if (!unreadOnlyRef.current || !notification.isRead) {
              setNotifications((prev) =>
                mergeUniqueNotifications([notification], prev),
              );
            }
          },
        });
      } catch (err) {
        if (controller.signal.aborted || isDisposed) {
          return;
        }
        // If ReadableStream isn't supported or auth failed fatally, do not spam reconnects
        if (
          err instanceof Error &&
          err.message.includes('ReadableStream is not supported')
        ) {
          return;
        }
      } finally {
        if (activeController === controller) {
          activeController = null;
        }
      }

      if (!isDisposed && !controller.signal.aborted) {
        clearReconnectTimer();
        const delay = reconnectDelay;
        reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_DELAY_MS);
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          void connectStream();
        }, delay);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        clearReconnectTimer();
        closeActiveStream();
      } else if (!isDisposed) {
        reconnectDelay = INITIAL_RECONNECT_DELAY_MS;
        void loadNotifications({ page: 1, silent: true });
        void connectStream();
      }
    };

    void connectStream();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isDisposed = true;
      clearReconnectTimer();
      closeActiveStream();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user, loadNotifications]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!isOpen) return;

    function handleMouseDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  function handleToggleDropdown() {
    setIsOpen((prev) => !prev);
  }

  async function handleNotificationClick(item: NotificationItem) {
    if (!item.isRead) {
      try {
        const res = await markNotificationReadRequest(item.id);
        setUnreadCount(res.unreadCount);
        setNotifications((prev) =>
          unreadOnly
            ? prev.filter((n) => n.id !== item.id)
            : prev.map((n) =>
                n.id === item.id ? { ...n, isRead: true } : n,
              ),
        );
      } catch {
        // Still allow navigation even if marking read fails transiently
      }
    }

    setIsOpen(false);
    if (item.issueId && user) {
      navigate(getIssueRouteForRole(user.role, item.issueId));
    }
  }

  async function handleMarkAllRead() {
    setIsMarkingAll(true);
    setError(null);
    try {
      const res = await markAllNotificationsReadRequest();
      setUnreadCount(res.unreadCount);
      setNotifications((prev) =>
        unreadOnly ? [] : prev.map((n) => ({ ...n, isRead: true })),
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to mark notifications as read.',
      );
    } finally {
      setIsMarkingAll(false);
    }
  }

  function handleLoadMore() {
    if (pagination.page < pagination.totalPages) {
      void loadNotifications({ page: pagination.page + 1, append: true });
    }
  }

  if (!user) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggleDropdown}
        aria-label="Notifications"
        aria-expanded={isOpen}
        aria-haspopup="true"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
          />
        </svg>
        {unreadCount > 0 && (
          <span
            aria-label={`${unreadCount} unread notifications`}
            className="absolute -top-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full bg-blue-700 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          aria-label="Notification Center"
          className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Notifications
              </h2>
              <p className="text-xs text-slate-500">{unreadCount} unread</p>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={isMarkingAll}
                  onClick={() => void handleMarkAllRead()}
                  className="text-xs font-semibold text-blue-700 hover:text-blue-800 disabled:opacity-50"
                >
                  {isMarkingAll ? 'Marking...' : 'Mark all as read'}
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
            <label
              htmlFor="notif-unread-only"
              className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700"
            >
              <input
                id="notif-unread-only"
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Unread only
            </label>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {isLoading ? (
              <div className="p-4">
                <LoadingIndicator label="Loading notifications..." />
              </div>
            ) : error ? (
              <div className="space-y-3 p-4">
                <ErrorMessage
                  title="Unable to load notifications"
                  message={error}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void loadNotifications({ page: 1 })}
                >
                  Retry
                </Button>
              </div>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">
                {unreadOnly
                  ? 'No unread notifications.'
                  : 'No notifications yet.'}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifications.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => void handleNotificationClick(item)}
                      className={`w-full px-4 py-3 text-left transition hover:bg-blue-50/40 ${
                        item.isRead ? 'bg-white' : 'bg-blue-50/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-sm ${
                            item.isRead
                              ? 'font-medium text-slate-700'
                              : 'font-semibold text-slate-900'
                          }`}
                        >
                          {item.subject}
                        </p>
                        {!item.isRead && (
                          <span
                            aria-label="Unread"
                            className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600"
                          />
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {item.body}
                      </p>
                      <time
                        dateTime={item.createdAt}
                        className="mt-1.5 block text-[11px] text-slate-400"
                      >
                        {formatDateTime(item.createdAt)}
                      </time>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {!isLoading &&
              !error &&
              pagination.page < pagination.totalPages && (
                <div className="border-t border-slate-100 p-3 text-center">
                  <Button
                    type="button"
                    variant="outline"
                    isLoading={isLoadingMore}
                    onClick={handleLoadMore}
                  >
                    Load more
                  </Button>
                </div>
              )}
          </div>
        </section>
      )}
    </div>
  );
}
