import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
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

function createControlledSseStream() {
  let controllerRef: ReadableStreamDefaultController<Uint8Array> | null = null;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controllerRef = controller;
    },
  });

  return {
    response: new Response(stream, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    }),
    push(eventText: string) {
      controllerRef?.enqueue(encoder.encode(eventText));
    },
    close() {
      try {
        controllerRef?.close();
      } catch {
        // Already closed
      }
    },
  };
}

describe('NotificationBell Real-Time SSE', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  afterEach(() => {
    clearAccessToken();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('connects to SSE, updates unread badge and list in real time, deduplicates, and aborts on unmount/logout', async () => {
    const sse = createControlledSseStream();
    let capturedSignal: AbortSignal | undefined;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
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

      if (url.endsWith('/auth/logout')) {
        return Promise.resolve(
          jsonResponse({ status: 'ok', message: 'Logged out' }),
        );
      }

      if (url.includes('/notifications/stream')) {
        capturedSignal = init?.signal ?? undefined;
        return Promise.resolve(sse.response);
      }

      if (url.includes('/notifications')) {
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

    const { unmount } = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/']}>
          <Navbar />
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(capturedSignal).toBeDefined();
    });

    // Open dropdown
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    await waitFor(() => {
      expect(screen.getByText('No notifications yet.')).toBeInTheDocument();
    });

    // Push connected + real-time notification event
    const notifPayload = {
      notification: {
        id: 'live-1',
        userId: 'u1',
        type: 'status_updated',
        subject: 'Live Status Update',
        body: 'Issue moved to In Progress.',
        issueId: 'iss-99',
        isRead: false,
        readAt: null,
        createdAt: '2026-02-15T10:00:00.000Z',
        updatedAt: '2026-02-15T10:00:00.000Z',
      },
      unreadCount: 1,
    };

    sse.push('event: connected\ndata: {"status":"connected"}\n\n');
    sse.push(`event: notification\ndata: ${JSON.stringify(notifPayload)}\n\n`);
    // Duplicate push with same ID should be deduplicated
    sse.push(`event: notification\ndata: ${JSON.stringify(notifPayload)}\n\n`);

    await waitFor(() => {
      expect(
        screen.getByLabelText('1 unread notifications'),
      ).toBeInTheDocument();
    });
    expect(screen.getAllByText('Live Status Update')).toHaveLength(1);

    // Logout aborts active SSE connection
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
    await waitFor(() => {
      expect(capturedSignal?.aborted).toBe(true);
    });

    unmount();
    sse.close();
  });

  it('reconnects automatically after a stream interruption', async () => {
    let streamAttempts = 0;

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
        streamAttempts += 1;
        if (streamAttempts === 1) {
          return Promise.reject(new Error('Network dropped'));
        }
        return Promise.resolve(createControlledSseStream().response);
      }

      if (url.includes('/notifications')) {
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

    const { unmount } = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/']}>
          <Navbar />
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(streamAttempts).toBe(1);
    });

    // Wait for the 2s initial reconnect timer
    await waitFor(
      () => {
        expect(streamAttempts).toBe(2);
      },
      { timeout: 4000 },
    );

    unmount();
  });
});
