import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';

describe('App', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders CIVIIC heading and the three platform roles', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              status: 'error',
              message: 'Refresh token missing',
            }),
            { status: 401, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }

      return Promise.resolve(
        new Response(
          JSON.stringify({
            status: 'ok',
            service: 'civiic-api',
            environment: 'test',
            timestamp: '2026-12-15T00:00:00.000Z',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    });

    render(<App />);

    expect(screen.getByRole('heading', { name: 'CIVIIC' })).toBeInTheDocument();
    expect(screen.getByText('Citizen')).toBeInTheDocument();
    expect(screen.getByText('Department Staff')).toBeInTheDocument();
    expect(screen.getByText('Admin')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Connected \(ok\)/i)).toBeInTheDocument();
    });
  });
});
