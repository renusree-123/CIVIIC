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
  email: 'meera@civiic.gov',
  role: 'admin',
  departmentId: null,
  phone: null,
  isActive: true,
};

const CITIZEN_USER = {
  id: 'citizen-1',
  name: 'Rohan Citizen',
  email: 'rohan@example.com',
  role: 'citizen',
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
  {
    id: 'd2',
    name: 'Water Supply',
    code: 'WATER',
    description: 'Water pipelines and drainage.',
    contactEmail: 'water@civiic.local',
    contactPhone: null,
    slaHours: 24,
    isActive: true,
  },
  {
    id: 'd3',
    name: 'Legacy Department',
    code: 'LEGACY',
    description: 'Inactive legacy unit.',
    slaHours: 72,
    isActive: false,
  },
];

const SAMPLE_STAFF = [
  {
    id: 's1',
    name: 'Amit Staff',
    email: 'amit@civiic.gov',
    role: 'department_staff',
    departmentId: 'd1',
    phone: '+91-9800000001',
    isActive: true,
    createdAt: '2026-01-10T09:00:00.000Z',
    updatedAt: '2026-01-10T09:00:00.000Z',
  },
  {
    id: 's2',
    name: 'Zara Staff',
    email: 'zara@civiic.gov',
    role: 'department_staff',
    departmentId: 'd2',
    phone: null,
    isActive: false,
    createdAt: '2026-01-11T09:00:00.000Z',
    updatedAt: '2026-01-12T09:00:00.000Z',
  },
];

function renderAdminStaff() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/admin/staff']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('AdminStaffPage', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('renders staff list, sidebar link, and supports department filtering', async () => {
    const staffRequests: string[] = [];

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
          jsonResponse({ status: 'ok', data: { departments: SAMPLE_DEPARTMENTS } }),
        );
      }
      if (url.includes('/admin/staff')) {
        staffRequests.push(url);
        const filtered = url.includes('departmentId=d2')
          ? [SAMPLE_STAFF[1]]
          : SAMPLE_STAFF;
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { staff: filtered } }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderAdminStaff();

    await waitFor(() => {
      expect(screen.getByText('Amit Staff')).toBeInTheDocument();
    });

    expect(screen.getByRole('link', { name: 'Manage Staff' })).toBeInTheDocument();
    expect(screen.getByText('amit@civiic.gov')).toBeInTheDocument();
    expect(screen.getByText('+91-9800000001')).toBeInTheDocument();
    expect(screen.getByText('Zara Staff')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Filter by Department/i), {
      target: { value: 'd2' },
    });

    await waitFor(() => {
      expect(screen.queryByText('Amit Staff')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Zara Staff')).toBeInTheDocument();
    expect(staffRequests.some((u) => u.includes('departmentId=d2'))).toBe(true);
  });

  it('shows loading, error with retry, and empty state', async () => {
    let staffCalls = 0;
    let resolveFirstStaff!: (value: Response) => void;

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
          jsonResponse({ status: 'ok', data: { departments: SAMPLE_DEPARTMENTS } }),
        );
      }
      if (url.includes('/admin/staff')) {
        staffCalls += 1;
        if (staffCalls === 1) {
          return new Promise<Response>((resolve) => {
            resolveFirstStaff = resolve;
          });
        }
        return Promise.resolve(jsonResponse({ status: 'ok', data: { staff: [] } }));
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderAdminStaff();

    await waitFor(() => {
      expect(screen.getByText(/Loading staff accounts/i)).toBeInTheDocument();
    });

    resolveFirstStaff(
      jsonResponse({ status: 'error', message: 'Staff fetch failed' }, 500),
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Staff fetch failed');
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(
        screen.getByText('No department staff accounts found.'),
      ).toBeInTheDocument();
    });
  });

  it('validates required fields and password length, creates staff with active departments only, and handles 409', async () => {
    const currentStaff = [...SAMPLE_STAFF];
    let returnDuplicateError = true;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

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
          jsonResponse({ status: 'ok', data: { departments: SAMPLE_DEPARTMENTS } }),
        );
      }
      if (url.includes('/admin/staff') && method === 'GET') {
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { staff: currentStaff } }),
        );
      }
      if (url.endsWith('/admin/staff') && method === 'POST') {
        if (returnDuplicateError) {
          return Promise.resolve(
            jsonResponse(
              { status: 'error', message: 'Email is already registered' },
              409,
            ),
          );
        }
        const body = JSON.parse(String(init?.body)) as {
          name: string;
          email: string;
          departmentId: string;
          phone?: string;
        };
        const created = {
          id: 's3',
          name: body.name,
          email: body.email,
          role: 'department_staff' as const,
          departmentId: body.departmentId,
          phone: body.phone ?? null,
          isActive: true,
          createdAt: '2026-01-13T09:00:00.000Z',
          updatedAt: '2026-01-13T09:00:00.000Z',
        };
        currentStaff.push(created);
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { staff: created } }, 201),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderAdminStaff();

    await waitFor(() => {
      expect(screen.getByText('Amit Staff')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create Staff' }));

    const dialog = screen.getByRole('dialog');
    const deptSelect = within(dialog).getByLabelText('Department');
    const optionsText = Array.from(deptSelect.querySelectorAll('option')).map(
      (opt) => opt.textContent,
    );
    expect(optionsText.some((t) => t?.includes('Roads & Infrastructure'))).toBe(true);
    expect(optionsText.some((t) => t?.includes('Legacy Department'))).toBe(false);

    // Required field validation
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create Staff' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Full name must be between 2 and 100 characters.',
    );

    // Password validation
    fireEvent.change(within(dialog).getByLabelText(/Full Name/i), {
      target: { value: 'Priya Sharma' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Email Address/i), {
      target: { value: 'priya@civiic.gov' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Initial Password/i), {
      target: { value: 'short' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create Staff' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Initial password must be between 8 and 128 characters.',
    );

    // 409 duplicate email preserves form values
    fireEvent.change(within(dialog).getByLabelText(/Initial Password/i), {
      target: { value: 'StrongPassword123!' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Phone/i), {
      target: { value: '+91-9999999999' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create Staff' }));

    await waitFor(() => {
      expect(within(dialog).getByRole('alert')).toHaveTextContent(
        'Email is already registered',
      );
    });
    expect(within(dialog).getByLabelText(/Full Name/i)).toHaveValue(
      'Priya Sharma',
    );

    // Successful creation
    returnDuplicateError = false;
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create Staff' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(screen.getByRole('status')).toHaveTextContent(
      'Staff account for "Priya Sharma" created successfully.',
    );
    expect(screen.getByText('Priya Sharma')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('StrongPassword123!');
  });

  it('edits staff, reassigns department, toggles active status, and preserves form values on API error', async () => {
    const currentStaff = [...SAMPLE_STAFF];
    let failNextPatch = true;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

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
          jsonResponse({ status: 'ok', data: { departments: SAMPLE_DEPARTMENTS } }),
        );
      }
      if (url.includes('/admin/staff') && method === 'GET') {
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { staff: currentStaff } }),
        );
      }
      if (url.includes('/admin/staff/s1') && method === 'PATCH') {
        if (failNextPatch) {
          return Promise.resolve(
            jsonResponse({ status: 'error', message: 'Conflict updating staff' }, 409),
          );
        }
        const body = JSON.parse(String(init?.body)) as {
          name: string;
          email: string;
          departmentId: string;
          phone: string | null;
          isActive: boolean;
        };
        currentStaff[0] = {
          ...currentStaff[0],
          ...body,
        };
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { staff: currentStaff[0] } }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderAdminStaff();

    await waitFor(() => {
      expect(screen.getByText('Amit Staff')).toBeInTheDocument();
    });

    const editButtons = screen.getAllByRole('button', { name: 'Edit' });
    fireEvent.click(editButtons[0]);

    const dialog = screen.getByRole('dialog');
    // No role or password fields in edit modal
    expect(within(dialog).queryByLabelText(/Initial Password/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Role/i)).not.toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/Full Name/i), {
      target: { value: 'Amit Kumar' },
    });
    fireEvent.change(within(dialog).getByLabelText('Department'), {
      target: { value: 'd2' },
    });
    fireEvent.click(within(dialog).getByLabelText('Account is Active'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => {
      expect(within(dialog).getByRole('alert')).toHaveTextContent(
        'Conflict updating staff',
      );
    });
    // Preserves edited form values after failure
    expect(within(dialog).getByLabelText(/Full Name/i)).toHaveValue('Amit Kumar');
    expect(within(dialog).getByLabelText('Department')).toHaveValue('d2');

    // Retry succeeds
    failNextPatch = false;
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(screen.getByText('Amit Kumar')).toBeInTheDocument();

    // Reactivate Amit Kumar
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]);
    const reactivateDialog = screen.getByRole('dialog');
    const activeCheckbox = within(reactivateDialog).getByLabelText('Account is Active');
    expect(activeCheckbox).not.toBeChecked();
    fireEvent.click(activeCheckbox);
    fireEvent.click(
      within(reactivateDialog).getByRole('button', { name: 'Save Changes' }),
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('disables edit action for the authenticated admin own account if present', async () => {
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
          jsonResponse({ status: 'ok', data: { departments: SAMPLE_DEPARTMENTS } }),
        );
      }
      if (url.includes('/admin/staff')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              staff: [
                {
                  id: ADMIN_USER.id,
                  name: ADMIN_USER.name,
                  email: ADMIN_USER.email,
                  departmentId: 'd1',
                  isActive: true,
                },
                SAMPLE_STAFF[0],
              ],
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderAdminStaff();

    await waitFor(() => {
      expect(screen.getByText('Amit Staff')).toBeInTheDocument();
    });

    const editButtons = screen.getAllByRole('button', { name: 'Edit' });
    expect(editButtons[0]).toBeDisabled();
    expect(editButtons[1]).not.toBeDisabled();
  });

  it('prevents non-admin users from accessing /admin/staff', async () => {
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

    renderAdminStaff();

    await waitFor(() => {
      expect(screen.queryByText('Staff Management')).not.toBeInTheDocument();
    });
  });
});
