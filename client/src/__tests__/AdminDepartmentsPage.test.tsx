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
    id: 'd1',
    name: 'Roads & Infrastructure',
    code: 'ROADS',
    description: 'Road repairs and paving.',
    contactEmail: 'roads@civiic.local',
    contactPhone: '+91-80-11112222',
    slaHours: 72,
    isActive: true,
  },
];

function renderAdminDepartments() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/admin/departments']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('AdminDepartmentsPage', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('shows loading state and renders department list from API', async () => {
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
        jsonResponse({
          status: 'ok',
          data: { departments: SAMPLE_DEPARTMENTS },
        }),
      );
    });

    renderAdminDepartments();

    await waitFor(() => {
      expect(screen.getByText('Roads & Infrastructure')).toBeInTheDocument();
    });

    expect(screen.getByText('ROADS')).toBeInTheDocument();
    expect(screen.getByText('roads@civiic.local')).toBeInTheDocument();
    expect(screen.getByText('+91-80-11112222')).toBeInTheDocument();
    expect(screen.getByText('72h')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('handles error with retry and empty state', async () => {
    let deptCalls = 0;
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
      deptCalls += 1;
      if (deptCalls === 1) {
        return Promise.resolve(
          jsonResponse({ status: 'error', message: 'Database error' }, 500),
        );
      }
      return Promise.resolve(
        jsonResponse({ status: 'ok', data: { departments: [] } }),
      );
    });

    renderAdminDepartments();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Database error');
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/No departments configured yet/i),
      ).toBeInTheDocument();
    });
  });

  it('validates required fields, handles 409 duplicate without losing form data, and creates a department', async () => {
    let postCalls = 0;
    let listCalls = 0;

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
      if (url.endsWith('/admin/departments') && init?.method === 'POST') {
        postCalls += 1;
        if (postCalls === 1) {
          return Promise.resolve(
            jsonResponse(
              { status: 'error', message: 'Department code already exists' },
              409,
            ),
          );
        }
        return Promise.resolve(
          jsonResponse(
            {
              status: 'ok',
              data: {
                department: {
                  id: 'd2',
                  name: 'Water Supply',
                  code: 'WATER',
                  description: 'Water lines',
                  contactEmail: 'water@civiic.local',
                  contactPhone: null,
                  slaHours: 48,
                  isActive: true,
                },
              },
            },
            201,
          ),
        );
      }
      listCalls += 1;
      return Promise.resolve(
        jsonResponse({
          status: 'ok',
          data: {
            departments:
              listCalls === 1
                ? SAMPLE_DEPARTMENTS
                : [
                    ...SAMPLE_DEPARTMENTS,
                    {
                      id: 'd2',
                      name: 'Water Supply',
                      code: 'WATER',
                      description: 'Water lines',
                      contactEmail: 'water@civiic.local',
                      contactPhone: null,
                      slaHours: 48,
                      isActive: true,
                    },
                  ],
          },
        }),
      );
    });

    renderAdminDepartments();

    await waitFor(() => {
      expect(screen.getByText('Roads & Infrastructure')).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Create Department/i }),
    );

    // Required field validation
    fireEvent.click(screen.getByRole('button', { name: /Save Department/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Department name must be between 2 and 100 characters.',
    );

    // Fill form and hit 409 duplicate error
    fireEvent.change(screen.getByLabelText(/Department Name/i), {
      target: { value: 'Water Supply' },
    });
    fireEvent.change(screen.getByLabelText(/Department Code/i), {
      target: { value: 'ROADS' },
    });
    fireEvent.change(screen.getByLabelText(/^Description$/i), {
      target: { value: 'Water lines' },
    });
    fireEvent.change(screen.getByLabelText(/SLA Hours/i), {
      target: { value: '48' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Department/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Department code already exists',
      );
    });

    // Form values preserved on error
    expect(screen.getByLabelText(/Department Name/i)).toHaveValue(
      'Water Supply',
    );

    // Fix code and submit successfully
    fireEvent.change(screen.getByLabelText(/Department Code/i), {
      target: { value: 'WATER' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Department/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'Department "Water Supply" created successfully.',
      );
    });
    expect(screen.getByText('Water Supply')).toBeInTheDocument();
  });

  it('edits a department, shows 409 when deactivation is blocked by active staff without losing data, and deactivates when allowed', async () => {
    let patchCalls = 0;
    let isDeactivated = false;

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
      if (url.endsWith('/admin/departments/d1') && init?.method === 'PATCH') {
        patchCalls += 1;
        if (patchCalls === 1) {
          return Promise.resolve(
            jsonResponse(
              {
                status: 'error',
                message:
                  'Cannot deactivate department while active staff members are assigned',
              },
              409,
            ),
          );
        }
        isDeactivated = true;
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              department: {
                ...SAMPLE_DEPARTMENTS[0],
                slaHours: 36,
                isActive: false,
              },
            },
          }),
        );
      }
      return Promise.resolve(
        jsonResponse({
          status: 'ok',
          data: {
            departments: [
              {
                ...SAMPLE_DEPARTMENTS[0],
                slaHours: isDeactivated ? 36 : 72,
                isActive: !isDeactivated,
              },
            ],
          },
        }),
      );
    });

    renderAdminDepartments();

    await waitFor(() => {
      expect(screen.getByText('Roads & Infrastructure')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));

    fireEvent.change(screen.getByLabelText(/SLA Hours/i), {
      target: { value: '36' },
    });
    fireEvent.click(screen.getByLabelText(/Department is Active/i));
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Cannot deactivate department while active staff members are assigned',
      );
    });

    // Form values preserved
    expect(screen.getByLabelText(/SLA Hours/i)).toHaveValue(36);

    // Retry deactivation -> succeeds
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'Department "Roads & Infrastructure" updated successfully.',
      );
    });
    expect(screen.getByText('Inactive')).toBeInTheDocument();
  });

  it('prevents non-admin users from accessing /admin/departments', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        status: 'ok',
        data: {
          user: {
            id: 'cit-1',
            name: 'Asha Citizen',
            email: 'asha@example.com',
            role: 'citizen',
            departmentId: null,
            phone: null,
            isActive: true,
          },
          accessToken: 'citizen-token',
        },
      }),
    );

    renderAdminDepartments();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Welcome back, Asha Citizen/i }),
      ).toBeInTheDocument();
    });
  });
});
