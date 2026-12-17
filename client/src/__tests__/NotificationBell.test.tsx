import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Navbar } from '../components/Navbar';
import { AuthProvider } from '../context/AuthContext';
import { clearAccessToken } from '../services/api';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const SAMPLE_NOTIFICATIONS = [
  {
    id: 'n1',
    userId: 'u1',
    type: 'status_updated',
    subject: 'Complaint Resolved',
    body: 'Complaint "Broken streetlight" has been marked as Resolved.',
    issueId: 'iss-1',
    isRead: false,
    readAt: null,
    createdAt: '2026-02-12T10:00:00.000Z',
    updatedAt: '2026-02-12T10:00:00.000Z',
  },
  {
    id: 'n2',
    userId: 'u1',
    type: 'comment_added',
    subject: 'Staff Progress Update',
    body: 'Ravi Staff posted a progress update.',
    issueId: 'iss-2',
    isRead: true,
    readAt: '2026-02-11T12:00:00.000Z',
    createdAt: '2026-02-11T10:00:00.000Z',
    updatedAt: '2026-02-11T12:00:00.000Z',
  },
];

function renderNavbarWithRoutes() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/']}>
        <Navbar />
        <Routes>
          <Route path="/" element={<div>Home View</div>} />
          <Route path="/issues/:id" element={<div>Citizen Issue View</div>} />
          <Route
            path="/admin/issues/:id"
            element={<div>Admin Issue View</div>}
          />
          <Route
            path="/staff/issues/:id"
            element={<div>Staff Issue View</div>}
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('NotificationBell', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('displays unread badge, loads dropdown, supports unreadOnly filter, load more, and mark all read', async () => {
    let unreadCount = 2;
    let notifications = [...SAMPLE_NOTIFICATIONS];
    const requestedUrls: string[] = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              user: {
                id: 'u1',
                name: 'Asha Citizen',
                email: 'asha@example.com',
                role: 'citizen',
                departmentId: null,
                phone: null,
                isActive: true,
              },
              accessToken: 'token-123',
            },
          }),
        );
      }

      if (url.includes('/notifications/read-all') && method === 'PATCH') {
        unreadCount = 0;
        notifications = notifications.map((n) => ({ ...n, isRead: true }));
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { updatedCount: 2, unreadCount: 0 },
          }),
        );
      }

      if (url.includes('/notifications') && method === 'GET') {
        requestedUrls.push(url);
        const isPage2 = url.includes('page=2');
        const isUnreadOnly = url.includes('unreadOnly=true');
        const list = isUnreadOnly
          ? notifications.filter((n) => !n.isRead)
          : isPage2
            ? [
                {
                  ...SAMPLE_NOTIFICATIONS[1],
                  id: 'n3',
                  subject: 'Older Notification',
                },
              ]
            : notifications;
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              notifications: list,
              unreadCount,
              pagination: {
                page: isPage2 ? 2 : 1,
                limit: 10,
                total: isUnreadOnly ? 1 : 12,
                totalPages: isUnreadOnly ? 1 : 2,
              },
            },
          }),
        );
      }

      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderNavbarWithRoutes();

    await waitFor(() => {
      expect(
        screen.getByLabelText('2 unread notifications'),
      ).toBeInTheDocument();
    });

    // Open dropdown
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

    await waitFor(() => {
      expect(screen.getByText('Complaint Resolved')).toBeInTheDocument();
    });
    expect(screen.getByText('Staff Progress Update')).toBeInTheDocument();

    // Load more pagination
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => {
      expect(screen.getByText('Older Notification')).toBeInTheDocument();
    });

    // Toggle unread-only filter
    fireEvent.click(screen.getByLabelText('Unread only'));
    await waitFor(() => {
      expect(
        requestedUrls.some((u) => u.includes('unreadOnly=true')),
      ).toBe(true);
    });
    expect(
      screen.queryByText('Staff Progress Update'),
    ).not.toBeInTheDocument();

    // Mark all as read
    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }));
    await waitFor(() => {
      expect(screen.getByText('No unread notifications.')).toBeInTheDocument();
    });
    expect(
      screen.queryByLabelText(/unread notifications/),
    ).not.toBeInTheDocument();
  });

  it('handles error with retry and empty state', async () => {
    let notifCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              user: {
                id: 'u1',
                name: 'Asha Citizen',
                email: 'asha@example.com',
                role: 'citizen',
                departmentId: null,
                phone: null,
                isActive: true,
              },
              accessToken: 'token-123',
            },
          }),
        );
      }
      if (url.includes('/notifications/stream')) {
        return Promise.resolve(new Response('', { status: 200 }));
      }
      if (url.includes('/notifications')) {
        notifCalls += 1;
        // First silent poll succeeds with empty; manual open fails; retry succeeds
        if (notifCalls === 2) {
          return Promise.resolve(
            jsonResponse(
              { status: 'error', message: 'Notifications unavailable' },
              500,
            ),
          );
        }
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              notifications: [],
              unreadCount: 0,
              pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderNavbarWithRoutes();

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Notifications' }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Notifications unavailable',
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByText('No notifications yet.')).toBeInTheDocument();
    });
  });

  it.each([
    ['citizen', 'Citizen Issue View'],
    ['admin', 'Admin Issue View'],
    ['department_staff', 'Staff Issue View'],
  ] as const)(
    'marks notification read and navigates to role-specific issue page for %s',
    async (role, expectedView) => {
      vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
        const url = typeof input === 'string' ? input : input.toString();
        const method = init?.method ?? 'GET';

        if (url.endsWith('/auth/refresh')) {
          return Promise.resolve(
            jsonResponse({
              status: 'ok',
              data: {
                user: {
                  id: 'u1',
                  name: `Test ${role}`,
                  email: `${role}@civiic.gov`,
                  role,
                  departmentId: role === 'department_staff' ? 'd1' : null,
                  phone: null,
                  isActive: true,
                },
                accessToken: 'token-123',
              },
            }),
          );
        }

        if (url.endsWith('/notifications/n1/read') && method === 'PATCH') {
          return Promise.resolve(
            jsonResponse({
              status: 'ok',
              data: {
                notification: { ...SAMPLE_NOTIFICATIONS[0], isRead: true },
                unreadCount: 0,
              },
            }),
          );
        }

        if (url.includes('/notifications/stream')) {
        return Promise.resolve(new Response('', { status: 200 }));
      }
      if (url.includes('/notifications')) {
          return Promise.resolve(
            jsonResponse({
              status: 'ok',
              data: {
                notifications: [SAMPLE_NOTIFICATIONS[0]],
                unreadCount: 1,
                pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
              },
            }),
          );
        }

        return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
      });

      const { unmount } = renderNavbarWithRoutes();

      await waitFor(() => {
        expect(
          screen.getByLabelText('1 unread notifications'),
        ).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
      await waitFor(() => {
        expect(screen.getByText('Complaint Resolved')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Complaint Resolved'));

      await waitFor(() => {
        expect(screen.getByText(expectedView)).toBeInTheDocument();
      });

      unmount();
    },
  );
});
