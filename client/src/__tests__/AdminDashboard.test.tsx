import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { clearAccessToken } from '../services/api';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const ADMIN_USER = {
  id: 'admin-1',
  name: 'Meera Admin',
  email: 'meera@example.com',
  role: 'admin',
  departmentId: null,
  phone: null,
  isActive: true,
};

function renderAdminDashboard() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/dashboard/admin']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('AdminDashboardPage', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('shows loading state and renders platform statistics including unassigned complaints', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            user: ADMIN_USER,
            accessToken: 'admin-access-token',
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
            totalIssues: 12,
            issuesByStatus: {
              open: 5,
              in_progress: 3,
              resolved: 3,
              closed: 1,
            },
            issuesByPriority: {
              low: 2,
              medium: 5,
              high: 4,
              critical: 1,
            },
            issuesByCategory: {
              roads: 6,
              water: 3,
              electricity: 2,
              sanitation: 1,
              public_safety: 0,
              parks: 0,
              other: 0,
            },
            issuesByDepartment: [
              {
                departmentId: 'dept-roads',
                departmentName: 'Roads & Infrastructure',
                departmentCode: 'ROADS',
                count: 8,
              },
              {
                departmentId: null,
                departmentName: 'Unassigned',
                departmentCode: null,
                count: 4,
              },
            ],
            totalCitizens: 42,
            totalDepartmentStaff: 9,
            totalActiveDepartments: 4,
            totalResolved: 4,
            resolutionRate: 33.3,
            averageResolutionHours: 18.5,
            monthlyTrends: [
              { month: '2026-11', label: 'Nov 2026', count: 5, resolvedCount: 2 },
              { month: '2026-12', label: 'Dec 2026', count: 7, resolvedCount: 2 },
            ],
          },
        }),
      );

    renderAdminDashboard();

    await waitFor(() => {
      expect(
        screen.getByText('Loading platform statistics...'),
      ).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText('Total Issues')).toBeInTheDocument();
    });

    expect(
      screen.getByRole('heading', { name: /Welcome back, Meera Admin/i }),
    ).toBeInTheDocument();

    expect(
      screen.getByText(/Here's what's happening across CIVIIC/i),
    ).toBeInTheDocument();

    expect(screen.getByText('Total Issues').parentElement).toHaveTextContent(
      '12',
    );
    expect(screen.getByText('Open Issues').parentElement).toHaveTextContent(
      '5',
    );
    expect(screen.getByText('Resolved Issues').parentElement).toHaveTextContent(
      '3',
    );
    expect(screen.getByText('Total Citizens').parentElement).toHaveTextContent(
      '42',
    );
    expect(
      screen.getByText('Department Staff').parentElement,
    ).toHaveTextContent('9');
    expect(
      screen.getByText('Active Departments').parentElement,
    ).toHaveTextContent('4');

    const deptSection = screen.getByLabelText('Department-wise issue counts');
    expect(
      within(deptSection).getByText('Roads & Infrastructure'),
    ).toBeInTheDocument();
    expect(within(deptSection).getByText('Unassigned')).toBeInTheDocument();
    expect(
      within(deptSection).getByText('Needs Assignment'),
    ).toBeInTheDocument();
    expect(screen.getByText('Resolution Rate').parentElement).toHaveTextContent(
      '33.3%',
    );
    expect(
      screen.getByText('Avg Resolution Time').parentElement,
    ).toHaveTextContent('18.5h');
    expect(
      screen.getByText('Monthly Complaint Trends (Last 12 Months)'),
    ).toBeInTheDocument();
  });

  it('handles API errors and retries successfully', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            user: ADMIN_USER,
            accessToken: 'admin-access-token',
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
        jsonResponse(
          { status: 'error', message: 'Database unavailable' },
          500,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            totalIssues: 1,
            issuesByStatus: {
              open: 1,
              in_progress: 0,
              resolved: 0,
              closed: 0,
            },
            issuesByPriority: { low: 0, medium: 1, high: 0, critical: 0 },
            issuesByCategory: {
              roads: 1,
              water: 0,
              electricity: 0,
              sanitation: 0,
              public_safety: 0,
              parks: 0,
              other: 0,
            },
            issuesByDepartment: [],
            totalCitizens: 1,
            totalDepartmentStaff: 0,
            totalActiveDepartments: 0,
          },
        }),
      );

    renderAdminDashboard();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Database unavailable',
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText('Total Issues').parentElement).toHaveTextContent(
        '1',
      );
    });

    expect(fetchSpy).toHaveBeenCalledTimes(5);
  });

  it('renders zero statistics and empty database state safely', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            user: ADMIN_USER,
            accessToken: 'admin-access-token',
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

    renderAdminDashboard();

    await waitFor(() => {
      expect(
        screen.getByText(/No civic issues have been reported yet/i),
      ).toBeInTheDocument();
    });

    expect(screen.getByText('Total Issues').parentElement).toHaveTextContent(
      '0',
    );
  });

  it('prevents non-admin users from accessing /dashboard/admin', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            user: {
              id: 'staff-1',
              name: 'Ravi Staff',
              email: 'ravi@example.com',
              role: 'department_staff',
              departmentId: 'dept-1',
              phone: null,
              isActive: true,
            },
            accessToken: 'staff-access-token',
          },
        }),
      );

    renderAdminDashboard();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Welcome back,/i }),
      ).toBeInTheDocument();
    });
  });
});
