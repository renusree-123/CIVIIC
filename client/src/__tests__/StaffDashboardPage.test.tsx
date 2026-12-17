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

const STAFF_USER = {
  id: 'staff-1',
  name: 'Ravi Staff',
  email: 'ravi@civiic.gov',
  role: 'department_staff',
  departmentId: 'd1',
  phone: null,
  isActive: true,
};

const CITIZEN_USER = {
  id: 'citizen-1',
  name: 'Asha Citizen',
  email: 'asha@example.com',
  role: 'citizen',
  departmentId: null,
  phone: null,
  isActive: true,
};

const SAMPLE_ISSUES = [
  {
    id: 'i1',
    title: 'Pothole on Main Avenue',
    description: 'Deep pothole near bus stop.',
    category: 'roads',
    images: [],
    location: { address: '1 Main Ave', ward: null, googleMapsUrl: null },
    status: 'open',
    priority: 'high',
    creator: { id: 'c1', name: 'Asha Citizen', role: 'citizen' },
    assignee: { id: 'staff-1', name: 'Ravi Staff', role: 'department_staff' },
    department: { id: 'd1', name: 'Roads & Infrastructure', code: 'ROADS' },
    voteCount: 14,
    createdAt: '2026-02-01T10:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'i2',
    title: 'Cracked sidewalk by school',
    description: 'Sidewalk slab broken.',
    category: 'roads',
    images: [],
    location: { address: '12 School St', ward: null, googleMapsUrl: null },
    status: 'in_progress',
    priority: 'medium',
    creator: { id: 'c2', name: 'Kiran Citizen', role: 'citizen' },
    assignee: { id: 'staff-2', name: 'Colleague Staff', role: 'department_staff' },
    department: { id: 'd1', name: 'Roads & Infrastructure', code: 'ROADS' },
    voteCount: 5,
    createdAt: '2026-02-02T10:00:00.000Z',
    updatedAt: '2026-02-02T10:00:00.000Z',
  },
  {
    id: 'i3',
    title: 'Repaved crosswalk completed',
    description: 'Crosswalk repainted.',
    category: 'roads',
    images: [],
    location: { address: '8 Park Rd', ward: null, googleMapsUrl: null },
    status: 'resolved',
    priority: 'low',
    creator: { id: 'c1', name: 'Asha Citizen', role: 'citizen' },
    assignee: { id: 'staff-1', name: 'Ravi Staff', role: 'department_staff' },
    department: { id: 'd1', name: 'Roads & Infrastructure', code: 'ROADS' },
    voteCount: 3,
    createdAt: '2026-02-03T10:00:00.000Z',
    updatedAt: '2026-02-03T10:00:00.000Z',
  },
];

function renderStaffDashboard() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/dashboard/staff']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('StaffDashboardPage', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('renders department context, statistics, assigned-to-me count, and recent issues', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { user: STAFF_USER, accessToken: 'staff-token' },
          }),
        );
      }
      if (url.includes('/issues/department/stats')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              totalIssues: 3,
              assignedToMeCount: 2,
              pendingIssues: 1,
              inProgressIssues: 1,
              resolvedIssues: 1,
              issuesByStatus: {
                open: 1,
                in_progress: 1,
                resolved: 1,
                closed: 0,
              },
            },
          }),
        );
      }
      if (url.includes('/issues/department')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              issues: SAMPLE_ISSUES,
              pagination: { page: 1, limit: 50, total: 3, totalPages: 1 },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderStaffDashboard();

    await waitFor(() => {
      expect(
        screen.getByText('Roads & Infrastructure (ROADS)'),
      ).toBeInTheDocument();
    });

    expect(screen.getByText('Welcome back, Ravi Staff')).toBeInTheDocument();
    expect(screen.getByText('Total Department Issues')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument(); // Assigned to Me count
    expect(screen.getAllByText('Pothole on Main Avenue')).toHaveLength(2);
    expect(screen.getByText('Cracked sidewalk by school')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Open Department Queue' }),
    ).toHaveAttribute('href', '/staff/issues');
  });

  it('handles loading, error with retry, and empty state', async () => {
    let calls = 0;
    let resolveFirst!: (value: Response) => void;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { user: STAFF_USER, accessToken: 'staff-token' },
          }),
        );
      }
      if (url.includes('/issues/department/stats')) {
        calls += 1;
        if (calls === 1) {
          return new Promise<Response>((resolve) => {
            resolveFirst = resolve;
          });
        }
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              totalIssues: 0,
              assignedToMeCount: 0,
              pendingIssues: 0,
              inProgressIssues: 0,
              resolvedIssues: 0,
              issuesByStatus: {
                open: 0,
                in_progress: 0,
                resolved: 0,
                closed: 0,
              },
            },
          }),
        );
      }
      if (url.includes('/issues/department')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              issues: [],
              pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderStaffDashboard();

    await waitFor(() => {
      expect(
        screen.getByText(/Loading department dashboard/i),
      ).toBeInTheDocument();
    });

    resolveFirst(
      jsonResponse({ status: 'error', message: 'Queue service down' }, 500),
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Queue service down');
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(
        screen.getByText('No complaints in your department queue yet.'),
      ).toBeInTheDocument();
    });
  });

  it('blocks non-staff users from accessing /dashboard/staff', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { user: CITIZEN_USER, accessToken: 'citizen-token' },
          }),
        );
      }
      return Promise.resolve(
        jsonResponse({ status: 'ok', data: { issues: [] } }),
      );
    });

    renderStaffDashboard();

    await waitFor(() => {
      expect(
        screen.queryByText('Department Staff Workspace'),
      ).not.toBeInTheDocument();
    });
  });
});
