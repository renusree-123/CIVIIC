import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

const SAMPLE_DEPARTMENTS = [
  {
    id: 'dept-roads',
    name: 'Roads & Infrastructure',
    code: 'ROADS',
    description: 'Road repairs',
    slaHours: 72,
    isActive: true,
  },
];

const SAMPLE_ISSUES = [
  {
    id: 'iss-1',
    title: 'Pothole near Central Market',
    description: 'Large pothole.',
    category: 'roads',
    images: [],
    location: {
      address: '14 Central Market',
      ward: 'Ward 4',
      latitude: 12.97,
      longitude: 77.59,
      googleMapsUrl: null,
    },
    status: 'open',
    priority: 'high',
    creator: { id: 'c1', name: 'Asha Citizen' },
    department: { id: 'dept-roads', name: 'Roads & Infrastructure', code: 'ROADS' },
    voteCount: 9,
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
  },
  {
    id: 'iss-2',
    title: 'Unassigned streetlight outage',
    description: 'Dark street.',
    category: 'electricity',
    images: [],
    location: {
      address: '22 Oak Lane',
      ward: 'Ward 2',
      latitude: 12.98,
      longitude: 77.6,
      googleMapsUrl: null,
    },
    status: 'in_progress',
    priority: 'critical',
    creator: { id: 'c2', name: 'Vikram Citizen' },
    department: null,
    voteCount: 4,
    createdAt: '2026-12-11T00:00:00.000Z',
    updatedAt: '2026-12-11T00:00:00.000Z',
  },
];

function renderAdminIssues() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/admin/issues']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('AdminIssuesPage', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('renders issue listing with departments, pagination, and View Details links', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { user: ADMIN_USER, accessToken: 'admin-token' },
          }),
        );
      }
      if (url.includes('/admin/departments')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { departments: SAMPLE_DEPARTMENTS },
          }),
        );
      }
      return Promise.resolve(
        jsonResponse({
          status: 'ok',
          data: {
            issues: SAMPLE_ISSUES,
            pagination: { page: 1, limit: 10, total: 22, totalPages: 3 },
          },
        }),
      );
    });

    renderAdminIssues();

    await waitFor(() => {
      expect(
        screen.getByText('Pothole near Central Market'),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByRole('heading', { name: 'Issue Management' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Total Results:').parentElement).toHaveTextContent(
      '22',
    );
    expect(
      screen.getByText('Unassigned streetlight outage'),
    ).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 3 (22 total)')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'View Details' })).toHaveLength(
      2,
    );
  });

  it('applies search, status, category, priority, department filters, and pagination', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation((input) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.endsWith('/auth/refresh')) {
          return Promise.resolve(
            jsonResponse({
              status: 'ok',
              data: { user: ADMIN_USER, accessToken: 'admin-token' },
            }),
          );
        }
        if (url.includes('/admin/departments')) {
          return Promise.resolve(
            jsonResponse({
              status: 'ok',
              data: { departments: SAMPLE_DEPARTMENTS },
            }),
          );
        }
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              issues: SAMPLE_ISSUES,
              pagination: { page: 1, limit: 10, total: 20, totalPages: 2 },
            },
          }),
        );
      });

    renderAdminIssues();

    await waitFor(() => {
      expect(
        screen.getByText('Pothole near Central Market'),
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/^Status$/i), {
      target: { value: 'open' },
    });
    fireEvent.change(screen.getByLabelText(/^Category$/i), {
      target: { value: 'roads' },
    });
    fireEvent.change(screen.getByLabelText(/^Priority$/i), {
      target: { value: 'high' },
    });
    fireEvent.change(screen.getByLabelText(/^Department$/i), {
      target: { value: 'dept-roads' },
    });
    fireEvent.change(screen.getByLabelText(/^Search$/i), {
      target: { value: 'Market' },
    });

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          '/api/v1/issues?page=1&limit=10&status=open&category=roads&priority=high&departmentId=dept-roads&search=Market',
        ),
        expect.any(Object),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/issues?page=2'),
        expect.any(Object),
      );
    });
  });

  it('handles API errors with retry and empty state with filter reset', async () => {
    let issueCallCount = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { user: ADMIN_USER, accessToken: 'admin-token' },
          }),
        );
      }
      if (url.includes('/admin/departments')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { departments: [] },
          }),
        );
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
      issueCallCount += 1;
      if (issueCallCount === 1) {
        return Promise.resolve(
          jsonResponse({ status: 'error', message: 'Failed to fetch' }, 500),
        );
      }
      return Promise.resolve(
        jsonResponse({
          status: 'ok',
          data: {
            issues: [],
            pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
          },
        }),
      );
    });

    renderAdminIssues();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Failed to fetch');
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/No matching complaints found/i),
      ).toBeInTheDocument();
    });
  });

  it('prevents non-admin users from accessing /admin/issues', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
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
          accessToken: 'staff-token',
        },
      }),
    );

    renderAdminIssues();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Welcome back,/i }),
      ).toBeInTheDocument();
    });
  });
});
