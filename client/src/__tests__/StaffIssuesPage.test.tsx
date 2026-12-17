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

const ADMIN_USER = {
  id: 'admin-1',
  name: 'Meera Admin',
  email: 'meera@civiic.gov',
  role: 'admin',
  departmentId: null,
  phone: null,
  isActive: true,
};

const PAGE_1_ISSUES = [
  {
    id: 'i1',
    title: 'Flooded intersection on 4th St',
    description: 'Storm drain backed up.',
    category: 'water',
    images: [],
    location: { address: '4th St & Pine', ward: null, googleMapsUrl: null },
    status: 'open',
    priority: 'critical',
    creator: { id: 'c1', name: 'Asha Citizen', role: 'citizen' },
    assignee: { id: 'staff-1', name: 'Ravi Staff', role: 'department_staff' },
    department: { id: 'd1', name: 'Water Supply', code: 'WATER' },
    voteCount: 22,
    createdAt: '2026-02-05T10:00:00.000Z',
    updatedAt: '2026-02-05T10:00:00.000Z',
  },
];

const PAGE_2_ISSUES = [
  {
    id: 'i2',
    title: 'Low water pressure in Ward 9',
    description: 'Morning supply pressure dropped.',
    category: 'water',
    images: [],
    location: { address: 'Ward 9', ward: null, googleMapsUrl: null },
    status: 'in_progress',
    priority: 'medium',
    creator: { id: 'c2', name: 'Rohan Citizen', role: 'citizen' },
    assignee: null,
    department: { id: 'd1', name: 'Water Supply', code: 'WATER' },
    voteCount: 6,
    createdAt: '2026-02-04T10:00:00.000Z',
    updatedAt: '2026-02-04T10:00:00.000Z',
  },
];

function renderStaffIssues() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/staff/issues']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('StaffIssuesPage', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('renders department queue, filters, sends assignedToMe=true, resets pagination, and paginates', async () => {
    const requestedUrls: string[] = [];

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
      if (url.includes('/issues/department')) {
        requestedUrls.push(url);
        const isPage2 = url.includes('page=2');
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              issues: isPage2 ? PAGE_2_ISSUES : PAGE_1_ISSUES,
              pagination: {
                page: isPage2 ? 2 : 1,
                limit: 10,
                total: 12,
                totalPages: 2,
              },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderStaffIssues();

    await waitFor(() => {
      expect(
        screen.getByText('Flooded intersection on 4th St'),
      ).toBeInTheDocument();
    });

    expect(screen.getAllByText('Ravi Staff').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('22')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'View Details' }),
    ).toHaveAttribute('href', '/staff/issues/i1');

    // Navigate to page 2
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(
        screen.getByText('Low water pressure in Ward 9'),
      ).toBeInTheDocument();
    });
    expect(requestedUrls.some((u) => u.includes('page=2'))).toBe(true);

    // Changing a filter resets page back to 1 and passes assignedToMe=true
    fireEvent.click(screen.getByLabelText('Assigned to Me'));
    await waitFor(() => {
      expect(
        requestedUrls.some(
          (u) => u.includes('assignedToMe=true') && u.includes('page=1'),
        ),
      ).toBe(true);
    });

    // Apply status, category, priority, and search filters
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'open' },
    });
    fireEvent.change(screen.getByLabelText('Category'), {
      target: { value: 'water' },
    });
    fireEvent.change(screen.getByLabelText('Priority'), {
      target: { value: 'critical' },
    });
    fireEvent.change(screen.getByLabelText('Search'), {
      target: { value: 'Flooded' },
    });

    await waitFor(() => {
      expect(
        requestedUrls.some(
          (u) =>
            u.includes('status=open') &&
            u.includes('category=water') &&
            u.includes('priority=critical') &&
            u.includes('search=Flooded') &&
            u.includes('assignedToMe=true'),
        ),
      ).toBe(true);
    });

    // Reset filters omits assignedToMe
    fireEvent.click(screen.getByRole('button', { name: 'Reset Filters' }));
    await waitFor(() => {
      const lastUrl = requestedUrls[requestedUrls.length - 1];
      expect(lastUrl).not.toContain('assignedToMe=true');
      expect(lastUrl).not.toContain('status=');
    });
  });

  it('handles API error and retry', async () => {
    let calls = 0;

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
      if (url.includes('/issues/department')) {
        calls += 1;
        if (calls === 1) {
          return Promise.resolve(
            jsonResponse({ status: 'error', message: 'Failed to load queue' }, 500),
          );
        }
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              issues: PAGE_1_ISSUES,
              pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderStaffIssues();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Failed to load queue');
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Flooded intersection on 4th St'),
      ).toBeInTheDocument();
    });
  });

  it('prevents non-staff users from accessing /staff/issues', async () => {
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
      return Promise.resolve(
        jsonResponse({ status: 'ok', data: {} }),
      );
    });

    renderStaffIssues();

    await waitFor(() => {
      expect(screen.queryByText('Department Queue')).not.toBeInTheDocument();
    });
  });
});
