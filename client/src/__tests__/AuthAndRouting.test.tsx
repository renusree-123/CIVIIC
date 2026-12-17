import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import {
  apiRequest,
  clearAccessToken,
  getAccessToken,
  refreshSessionRequest,
} from '../services/api';
import type { UserRole } from '../types/auth';

function renderAt(initialRoute: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockUnauthenticatedRefreshFirst() {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
    jsonResponse({ status: 'error', message: 'Refresh token missing' }, 401),
  );
}

describe('CIVIIC Frontend Authentication & Session Persistence', () => {
  beforeEach(() => {
    clearAccessToken();
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('restores authentication on browser reload via POST /api/v1/auth/refresh without using web storage', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            user: {
              id: 'c1',
              name: 'Asha Citizen',
              email: 'asha@example.com',
              role: 'citizen',
              departmentId: null,
              phone: null,
              isActive: true,
            },
            accessToken: 'restored-in-memory-token',
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            issues: [],
            pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
          },
        }),
      );

    renderAt('/dashboard/citizen');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Welcome back, Asha Citizen/i }),
      ).toBeInTheDocument();
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/auth/refresh',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
    expect(getAccessToken()).toBe('restored-in-memory-token');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('registers a citizen, keeps tokens out of localStorage/sessionStorage, and redirects to Citizen Dashboard', async () => {
    const fetchSpy = mockUnauthenticatedRefreshFirst()
      .mockResolvedValueOnce(
        jsonResponse(
          {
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
              accessToken: 'in-memory-jwt-token',
            },
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            issues: [],
            pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
          },
        }),
      );

    renderAt('/register');

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Create citizen account/i }),
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: 'Asha Citizen' },
    });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'asha@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: 'StrongPassword123!' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Create citizen account/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Welcome back, Asha Citizen/i }),
      ).toBeInTheDocument();
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/auth/register',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('displays backend validation error on failed registration', async () => {
    mockUnauthenticatedRefreshFirst().mockResolvedValueOnce(
      jsonResponse(
        {
          status: 'error',
          message: 'Email is already registered',
        },
        409,
      ),
    );

    renderAt('/register');

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Create citizen account/i }),
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: 'Asha Citizen' },
    });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'asha@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Password/i), {
      target: { value: 'StrongPassword123!' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Create citizen account/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Email is already registered',
      );
    });
  });

  it.each<[UserRole, string, string]>([
    ['citizen', 'Welcome back, Test citizen', 'Report Issue'],
    ['department_staff', 'Welcome back, Test department_staff', 'Department Queue'],
    ['admin', 'Welcome back, Test admin', 'Admin Console'],
  ])(
    'logs in %s and redirects to their role dashboard with role-based sidebar',
    async (role, expectedHeading, expectedSidebarLink) => {
      const fetchSpy = mockUnauthenticatedRefreshFirst().mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            user: {
              id: `user-${role}`,
              name: `Test ${role}`,
              email: `${role}@example.com`,
              role,
              departmentId: null,
              phone: null,
              isActive: true,
            },
            accessToken: `token-${role}`,
          },
        }),
      );

      if (role === 'citizen') {
        fetchSpy.mockResolvedValueOnce(
          jsonResponse({
            status: 'ok',
            data: {
              issues: [],
              pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
            },
          }),
        );
      }

      if (role === 'admin') {
        fetchSpy.mockResolvedValueOnce(
          jsonResponse({
            status: 'ok',
            data: {
              totalIssues: 0,
              issuesByStatus: {
                open: 0,
                in_progress: 0,
                resolved: 0,
                closed: 0,
              },
              issuesByPriority: { low: 0, medium: 0, high: 0, critical: 0 },
              issuesByCategory: {
                roads: 0,
                water: 0,
                electricity: 0,
                sanitation: 0,
                public_safety: 0,
                parks: 0,
                other: 0,
              },
              issuesByDepartment: [],
              totalCitizens: 0,
              totalDepartmentStaff: 0,
              totalActiveDepartments: 0,
            },
          }),
        );
      }

      renderAt('/login');

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /^Sign in$/i }),
        ).toBeInTheDocument();
      });

      fireEvent.change(screen.getByLabelText(/Email address/i), {
        target: { value: `${role}@example.com` },
      });
      fireEvent.change(screen.getByLabelText(/Password/i), {
        target: { value: 'Password123!' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Sign in$/i }));

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: expectedHeading }),
        ).toBeInTheDocument();
      });
      expect(screen.getByText(expectedSidebarLink)).toBeInTheDocument();
    },
  );

  it('displays backend error message on invalid login credentials', async () => {
    mockUnauthenticatedRefreshFirst().mockResolvedValueOnce(
      jsonResponse(
        {
          status: 'error',
          message: 'Invalid email or password',
        },
        401,
      ),
    );

    renderAt('/login');

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /^Sign in$/i }),
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'wrong@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: 'WrongPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Sign in$/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Invalid email or password',
      );
    });
  });

  it('redirects unauthenticated users from protected routes to /login when refresh fails', async () => {
    mockUnauthenticatedRefreshFirst();

    renderAt('/dashboard/admin');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Sign in to CIVIIC' }),
      ).toBeInTheDocument();
    });
  });

  it('blocks cross-role access and logs out cleanly', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            user: {
              id: 'c1',
              name: 'Asha Citizen',
              email: 'asha@example.com',
              role: 'citizen',
              departmentId: null,
              phone: null,
              isActive: true,
            },
            accessToken: 'restored-citizen-token',
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            notifications: [],
            unreadCount: 0,
            pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
          },
        }),
      )
      .mockResolvedValueOnce(new Response('', { status: 200 }))
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            issues: [],
            pagination: { page: 1, limit: 5, total: 0, totalPages: 0 },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            totalIssues: 0,
            pendingIssues: 0,
            inProgressIssues: 0,
            resolvedIssues: 0,
            issuesByStatus: { open: 0, in_progress: 0, resolved: 0, closed: 0 },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          message: 'Logged out successfully',
        }),
      );

    renderAt('/dashboard/admin');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Welcome back, Asha Citizen/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Logout/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Sign in to CIVIIC' }),
      ).toBeInTheDocument();
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/auth/logout',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
    expect(getAccessToken()).toBeNull();
  });

  it('performs one controlled refresh-and-retry on 401 and deduplicates concurrent refresh requests', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      // First /auth/me fails with 401 (expired access token)
      .mockResolvedValueOnce(
        jsonResponse({ status: 'error', message: 'Expired token' }, 401),
      )
      // Single /auth/refresh succeeds
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            user: {
              id: 'c1',
              name: 'Asha Citizen',
              email: 'asha@example.com',
              role: 'citizen',
              departmentId: null,
              phone: null,
              isActive: true,
            },
            accessToken: 'fresh-access-token',
          },
        }),
      )
      // Retried /auth/me succeeds
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: { user: { id: 'c1', name: 'Asha Citizen' } },
        }),
      );

    const meResult = await apiRequest<{ user: { id: string } }>('/auth/me');
    expect(meResult.user.id).toBe('c1');
    expect(getAccessToken()).toBe('fresh-access-token');
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    // Concurrent refresh calls share a single /auth/refresh network request
    fetchSpy.mockClear();
    fetchSpy.mockResolvedValueOnce(
      jsonResponse({
        status: 'ok',
        data: {
          user: { id: 'c1', name: 'Asha Citizen' },
          accessToken: 'deduped-token',
        },
      }),
    );

    const [r1, r2, r3] = await Promise.all([
      refreshSessionRequest(),
      refreshSessionRequest(),
      refreshSessionRequest(),
    ]);

    expect(r1.accessToken).toBe('deduped-token');
    expect(r2.accessToken).toBe('deduped-token');
    expect(r3.accessToken).toBe('deduped-token');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
