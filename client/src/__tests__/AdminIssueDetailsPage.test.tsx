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

const BASE_ISSUE = {
  id: 'iss-100',
  title: 'Collapsed storm drain',
  description: 'Drain cover collapsed on Main Street.',
  category: 'roads',
  images: ['/uploads/drain.jpg'],
  location: {
    address: '14 Main Street',
    ward: 'Ward 4',
    latitude: 12.9716,
    longitude: 77.5946,
    coordinates: { lat: 12.9716, lng: 77.5946 },
    googleMapsUrl: 'https://www.google.com/maps?q=12.9716,77.5946',
  },
  status: 'open',
  priority: 'high',
  creator: { id: 'cit-1', name: 'Asha Citizen', role: 'citizen' },
  assignee: null,
  department: null,
  voteCount: 6,
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

const DEPARTMENTS = [
  {
    id: 'dept-roads',
    name: 'Roads & Infrastructure',
    code: 'ROADS',
    description: 'Roads',
    slaHours: 72,
    isActive: true,
  },
];

const STAFF = [
  {
    id: 'staff-1',
    name: 'Ravi Staff',
    email: 'ravi@example.com',
    departmentId: 'dept-roads',
    isActive: true,
  },
];

function renderAdminIssueDetail(issueId = 'iss-100') {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[`/admin/issues/${issueId}`]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('AdminIssueDetailsPage', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('loads complaint details, filters staff by selected department, and saves assignment', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation((input, init) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.endsWith('/auth/refresh')) {
          return Promise.resolve(
            jsonResponse({
              status: 'ok',
              data: { user: ADMIN_USER, accessToken: 'admin-token' },
            }),
          );
        }
        if (url.endsWith('/issues/iss-100/comments')) {
          return Promise.resolve(
            jsonResponse({ status: 'ok', data: { comments: [] } }),
          );
        }
        if (url.endsWith('/issues/iss-100/activity')) {
          return Promise.resolve(
            jsonResponse({ status: 'ok', data: { activities: [] } }),
          );
        }
        if (url.endsWith('/issues/iss-100/assign') && init?.method === 'PATCH') {
          return Promise.resolve(
            jsonResponse({
              status: 'ok',
              data: {
                issue: {
                  ...BASE_ISSUE,
                  department: {
                    id: 'dept-roads',
                    name: 'Roads & Infrastructure',
                    code: 'ROADS',
                  },
                  assignee: {
                    id: 'staff-1',
                    name: 'Ravi Staff',
                    role: 'department_staff',
                  },
                },
              },
            }),
          );
        }
        if (url.endsWith('/issues/iss-100')) {
          return Promise.resolve(
            jsonResponse({ status: 'ok', data: { issue: BASE_ISSUE } }),
          );
        }
        if (url.includes('/admin/departments')) {
          return Promise.resolve(
            jsonResponse({ status: 'ok', data: { departments: DEPARTMENTS } }),
          );
        }
        if (url.includes('/admin/staff')) {
          return Promise.resolve(
            jsonResponse({ status: 'ok', data: { staff: STAFF } }),
          );
        }
        return Promise.resolve(jsonResponse({ status: 'error' }, 404));
      });

    renderAdminIssueDetail();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Collapsed storm drain' }),
      ).toBeInTheDocument();
    });

    expect(screen.getByText('14 Main Street')).toBeInTheDocument();
    expect(screen.getByText(/12\.9716, 77\.5946/)).toBeInTheDocument();
    expect(screen.getByText('Asha Citizen')).toBeInTheDocument();

    // Validation when no department is selected
    fireEvent.click(screen.getByRole('button', { name: /Save Assignment/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please select a department',
    );

    // Select department -> loads staff filtered by department
    fireEvent.change(screen.getByLabelText(/^Department$/i), {
      target: { value: 'dept-roads' },
    });

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/admin/staff?activeOnly=true&departmentId=dept-roads'),
        expect.any(Object),
      );
    });

    await waitFor(() => {
      expect(
        screen.getByRole('option', { name: 'Ravi Staff' }),
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Staff Member/i), {
      target: { value: 'staff-1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Assignment/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'Complaint assignment updated.',
      );
    });
  });

  it('updates status and recovers from HTTP 409 conflicts by fetching the latest issue', async () => {
    let statusCalls = 0;
    let issueGetCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { user: ADMIN_USER, accessToken: 'admin-token' },
          }),
        );
      }
      if (url.endsWith('/issues/iss-100/comments')) {
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { comments: [] } }),
        );
      }
      if (url.endsWith('/issues/iss-100/activity')) {
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { activities: [] } }),
        );
      }
      if (url.includes('/admin/departments')) {
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { departments: DEPARTMENTS } }),
        );
      }
      if (url.endsWith('/issues/iss-100/status') && init?.method === 'PATCH') {
        statusCalls += 1;
        if (statusCalls === 1) {
          return Promise.resolve(
            jsonResponse(
              { status: 'error', message: 'Conflict: modified concurrently' },
              409,
            ),
          );
        }
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { issue: { ...BASE_ISSUE, status: 'closed' } },
          }),
        );
      }
      if (url.endsWith('/issues/iss-100')) {
        issueGetCalls += 1;
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              issue:
                issueGetCalls === 1
                  ? BASE_ISSUE
                  : { ...BASE_ISSUE, status: 'in_progress' },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'error' }, 404));
    });

    renderAdminIssueDetail();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Collapsed storm drain' }),
      ).toBeInTheDocument();
    });

    // First status update hits 409 Conflict -> re-fetches latest issue ('in_progress')
    fireEvent.click(screen.getByRole('button', { name: /Update Status/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /updated by another user/i,
      );
    });

    // Now current status is in_progress, transition to closed succeeds
    fireEvent.change(screen.getByLabelText(/Next Status/i), {
      target: { value: 'closed' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Update Status/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'Complaint status updated.',
      );
    });
    expect(
      screen.getByText(/Closed issues cannot transition/i),
    ).toBeInTheDocument();
  });

  it('supports adding comments and deleting comments after confirmation', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { user: ADMIN_USER, accessToken: 'admin-token' },
          }),
        );
      }
      if (url.endsWith('/issues/iss-100/comments') && !init?.method?.match(/POST/)) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              comments: [
                {
                  id: 'com-1',
                  issueId: 'iss-100',
                  author: { id: 'cit-1', name: 'Asha Citizen', role: 'citizen' },
                  content: 'Spam or outdated note',
                  createdAt: '2026-12-12T00:00:00.000Z',
                  updatedAt: '2026-12-12T00:00:00.000Z',
                },
              ],
            },
          }),
        );
      }
      if (url.endsWith('/issues/iss-100/comments') && init?.method === 'POST') {
        return Promise.resolve(
          jsonResponse(
            {
              status: 'ok',
              data: {
                comment: {
                  id: 'com-2',
                  issueId: 'iss-100',
                  author: { id: 'admin-1', name: 'Meera Admin', role: 'admin' },
                  content: 'Assigned to Roads team.',
                  createdAt: '2026-12-13T00:00:00.000Z',
                  updatedAt: '2026-12-13T00:00:00.000Z',
                },
              },
            },
            201,
          ),
        );
      }
      if (
        url.endsWith('/issues/iss-100/comments/com-1') &&
        init?.method === 'DELETE'
      ) {
        return Promise.resolve(
          jsonResponse({ status: 'ok', message: 'Comment removed' }),
        );
      }
      if (url.endsWith('/issues/iss-100')) {
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { issue: BASE_ISSUE } }),
        );
      }
      if (url.includes('/admin/departments')) {
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { departments: DEPARTMENTS } }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'error' }, 404));
    });

    renderAdminIssueDetail();

    await waitFor(() => {
      expect(screen.getByText('Spam or outdated note')).toBeInTheDocument();
    });

    // Delete with confirmation
    fireEvent.click(screen.getByRole('button', { name: /^Delete$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Delete/i }));

    await waitFor(() => {
      expect(
        screen.queryByText('Spam or outdated note'),
      ).not.toBeInTheDocument();
    });

    // Add comment
    fireEvent.change(screen.getByLabelText(/Add Admin Comment/i), {
      target: { value: 'Assigned to Roads team.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Post Comment/i }));

    await waitFor(() => {
      expect(screen.getByText('Assigned to Roads team.')).toBeInTheDocument();
    });
  });

  it('prevents non-admin users from accessing /admin/issues/:id', async () => {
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

    renderAdminIssueDetail();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Welcome back,/i }),
      ).toBeInTheDocument();
    });
  });
});
