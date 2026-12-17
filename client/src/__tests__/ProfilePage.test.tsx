import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { clearAccessToken, getAccessToken } from '../services/api';
import type { AuthUser, UserRole } from '../types/auth';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeUser(role: UserRole = 'citizen'): AuthUser {
  return {
    id: `${role}-1`,
    name: 'Asha Citizen',
    email: `${role}@civiic.local`,
    role,
    departmentId: role === 'department_staff' ? 'dept-1' : null,
    phone: '+1 555 010 2000',
    isActive: true,
  };
}

function renderProfileRoute(initialRoute = '/profile') {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('Milestone B: ProfilePage & Route Protection', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated users from /profile to /login', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({ status: 'error', message: 'Refresh token missing' }, 401),
    );

    renderProfileRoute('/profile');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Sign in to CIVIIC/i }),
      ).toBeInTheDocument();
    });
  });

  it.each<UserRole>(['citizen', 'department_staff', 'admin'])(
    'allows %s role to access /profile and displays Sidebar Profile link',
    async (role) => {
      const user = makeUser(role);
      vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.endsWith('/auth/refresh')) {
          return Promise.resolve(
            jsonResponse({
              status: 'ok',
              data: { user, accessToken: 'token-123' },
            }),
          );
        }
        return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
      });

      renderProfileRoute('/profile');

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: /My Profile/i }),
        ).toBeInTheDocument();
      });

      expect(screen.getByText(user.email)).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'Profile' }),
      ).toBeInTheDocument();
    },
  );

  it('supports editing, validating, canceling, and saving profile updates with immediate auth sync', async () => {
    const user = makeUser('citizen');
    let savedPayload: unknown = null;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { user, accessToken: 'token-123' },
          }),
        );
      }
      if (url.endsWith('/auth/me') && init?.method === 'PATCH') {
        savedPayload = JSON.parse(String(init.body));
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: {
              user: {
                ...user,
                name: 'Asha Updated',
                phone: '+1 555 888 7777',
              },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderProfileRoute('/profile');

    await waitFor(() => {
      expect(screen.getAllByText('Asha Citizen').length).toBeGreaterThan(0);
    });

    // Open edit mode and cancel -> restores original values without API call
    fireEvent.click(screen.getByRole('button', { name: /Edit Profile/i }));
    const nameInput = screen.getByLabelText(/Full Name/i);
    fireEvent.change(nameInput, { target: { value: 'Temp Name' } });
    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));

    expect(screen.getAllByText('Asha Citizen').length).toBeGreaterThan(0);
    expect(savedPayload).toBeNull();

    // Edit again and trigger client-side validation error
    fireEvent.click(screen.getByRole('button', { name: /Edit Profile/i }));
    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: 'A' },
    });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), {
      target: { value: 'bad!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    expect(
      screen.getByText('Name must be at least 2 characters.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Please provide a valid phone number (7 to 20 characters).',
      ),
    ).toBeInTheDocument();

    // Enter valid values and save
    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: 'Asha Updated' },
    });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), {
      target: { value: '+1 555 888 7777' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Profile updated successfully.'),
      ).toBeInTheDocument();
    });

    expect(savedPayload).toEqual({
      name: 'Asha Updated',
      phone: '+1 555 888 7777',
    });
    expect(screen.getAllByText('Asha Updated').length).toBeGreaterThanOrEqual(
      1,
    );
  });

  it('toggles password visibility, handles incorrect current password, and updates password cleanly', async () => {
    const user = makeUser('citizen');
    let attempt = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { user, accessToken: 'token-initial' },
          }),
        );
      }
      if (url.endsWith('/auth/password') && init?.method === 'PATCH') {
        attempt += 1;
        if (attempt === 1) {
          return Promise.resolve(
            jsonResponse(
              { status: 'error', message: 'Current password is incorrect' },
              400,
            ),
          );
        }
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            message: 'Password updated successfully',
            data: { accessToken: 'token-rotated' },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderProfileRoute('/profile');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Change Password/i }),
      ).toBeInTheDocument();
    });

    const currentInput = screen.getByLabelText(/^Current Password$/i);
    const newInput = screen.getByLabelText(/^New Password$/i);
    const confirmInput = screen.getByLabelText(/^Confirm New Password$/i);

    expect(currentInput).toHaveAttribute('type', 'password');
    fireEvent.click(
      screen.getByRole('button', { name: /Show current password/i }),
    );
    expect(currentInput).toHaveAttribute('type', 'text');

    // First attempt: backend rejects incorrect current password
    fireEvent.change(currentInput, { target: { value: 'WrongPass123!' } });
    fireEvent.change(newInput, { target: { value: 'StrongNewPass123!' } });
    fireEvent.change(confirmInput, {
      target: { value: 'StrongNewPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Change Password/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Current password is incorrect',
      );
    });

    // Second attempt: succeeds and clears password fields + updates rotated token
    fireEvent.change(currentInput, { target: { value: 'CorrectPass123!' } });
    fireEvent.click(screen.getByRole('button', { name: /Change Password/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Password updated successfully/i),
      ).toBeInTheDocument();
    });

    expect((currentInput as HTMLInputElement).value).toBe('');
    expect((newInput as HTMLInputElement).value).toBe('');
    expect((confirmInput as HTMLInputElement).value).toBe('');
    expect(getAccessToken()).toBe('token-rotated');
  });
});
