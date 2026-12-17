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

const CITIZEN_USER = {
  id: 'citizen-1',
  name: 'Asha Citizen',
  email: 'asha@example.com',
  role: 'citizen',
  departmentId: null,
  phone: null,
  isActive: true,
};

function mockAuthenticatedRefresh() {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(
      jsonResponse({
        status: 'ok',
        data: {
          user: CITIZEN_USER,
          accessToken: 'citizen-access-token',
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
    .mockResolvedValueOnce(new Response('', { status: 200 }));
}

function renderCitizenRoute(route: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('Citizen Dashboard & Issue Flows', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('loads Citizen Dashboard with real counts and recent issues', async () => {
    mockAuthenticatedRefresh().mockResolvedValueOnce(
      jsonResponse({
        status: 'ok',
        data: {
          issues: [
            {
              id: 'i1',
              title: 'Pothole on Main Street',
              description: 'Deep pothole near bus stop.',
              category: 'roads',
              images: [],
              location: {
                address: '10 Main Street',
                ward: 'Ward 4',
                latitude: 12.97,
                longitude: 77.59,
                googleMapsUrl: null,
              },
              status: 'open',
              priority: 'high',
              creator: { id: 'citizen-1', name: 'Asha Citizen' },
              department: null,
              voteCount: 4,
              createdAt: '2026-12-10T00:00:00.000Z',
              updatedAt: '2026-12-10T00:00:00.000Z',
            },
            {
              id: 'i2',
              title: 'Leaking water valve',
              description: 'Valve leaking steadily.',
              category: 'water',
              images: [],
              location: {
                address: '20 Oak Street',
                ward: 'Ward 4',
                latitude: 12.98,
                longitude: 77.6,
                googleMapsUrl: null,
              },
              status: 'resolved',
              priority: 'medium',
              creator: { id: 'citizen-1', name: 'Asha Citizen' },
              department: null,
              voteCount: 2,
              createdAt: '2026-12-11T00:00:00.000Z',
              updatedAt: '2026-12-11T00:00:00.000Z',
            },
          ],
          pagination: { page: 1, limit: 5, total: 2, totalPages: 1 },
        },
      }),
    )
    .mockResolvedValueOnce(
      jsonResponse({
        status: 'ok',
        data: {
          totalIssues: 2,
          pendingIssues: 1,
          inProgressIssues: 1,
          resolvedIssues: 0,
          issuesByStatus: { open: 1, in_progress: 1, resolved: 0, closed: 0 },
        },
      }),
    );

    renderCitizenRoute('/dashboard/citizen');

    await waitFor(() => {
      expect(screen.getByText('Pothole on Main Street')).toBeInTheDocument();
    });

    expect(
      screen.getByRole('heading', { name: /Welcome back, Asha Citizen/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Leaking water valve')).toBeInTheDocument();
    expect(screen.getByText('Total Reported').parentElement).toHaveTextContent(
      '2',
    );
  });

  it('submits a new issue with multipart/form-data and uploaded image', async () => {
    const fetchSpy = mockAuthenticatedRefresh()
      .mockResolvedValueOnce(
        jsonResponse(
          {
            status: 'ok',
            data: {
              issue: {
                id: 'created-1',
                title: 'Flooded intersection',
                description: 'Drainage blocked after rain.',
                category: 'roads',
                images: ['/uploads/photo.png'],
                location: {
                  address: '14 Market Road',
                  ward: 'Ward 7',
                  latitude: 12.9716,
                  longitude: 77.5946,
                  coordinates: { lat: 12.9716, lng: 77.5946 },
                  googleMapsUrl: 'https://www.google.com/maps?q=12.9716,77.5946',
                },
                status: 'open',
                priority: 'high',
                creator: { id: 'citizen-1', name: 'Asha Citizen' },
                department: null,
                voteCount: 0,
                createdAt: '2026-12-15T00:00:00.000Z',
                updatedAt: '2026-12-15T00:00:00.000Z',
              },
            },
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            issue: {
              id: 'created-1',
              title: 'Flooded intersection',
              description: 'Drainage blocked after rain.',
              category: 'roads',
              images: ['/uploads/photo.png'],
              location: {
                address: '14 Market Road',
                ward: 'Ward 7',
                latitude: 12.9716,
                longitude: 77.5946,
                coordinates: { lat: 12.9716, lng: 77.5946 },
                googleMapsUrl: 'https://www.google.com/maps?q=12.9716,77.5946',
              },
              status: 'open',
              priority: 'high',
              creator: { id: 'citizen-1', name: 'Asha Citizen' },
              department: null,
              voteCount: 0,
              createdAt: '2026-12-15T00:00:00.000Z',
              updatedAt: '2026-12-15T00:00:00.000Z',
            },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ status: 'ok', data: { comments: [] } }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ status: 'ok', data: { activities: [] } }),
      );

    renderCitizenRoute('/issues/report');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Report a Civic Issue' }),
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Issue Title/i), {
      target: { value: 'Flooded intersection' },
    });
    fireEvent.change(screen.getByLabelText(/Description/i), {
      target: { value: 'Drainage blocked after rain.' },
    });
    fireEvent.change(screen.getByLabelText(/Street Address/i), {
      target: { value: '14 Market Road' },
    });
    fireEvent.change(screen.getByLabelText(/Latitude/i), {
      target: { value: '12.9716' },
    });
    fireEvent.change(screen.getByLabelText(/Longitude/i), {
      target: { value: '77.5946' },
    });

    const file = new File(['png-bytes'], 'evidence.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText(/Evidence Photos/i), {
      target: { files: [file] },
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Issue/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Flooded intersection' }),
      ).toBeInTheDocument();
    });

    const postCall = fetchSpy.mock.calls.find((call) =>
      String(call[0]).endsWith('/issues'),
    );
    expect(postCall).toBeDefined();
    expect(postCall?.[1]?.body).toBeInstanceOf(FormData);
  });

  it('lists My Issues and Public Issues with category/status filtering', async () => {
    const fetchSpy = mockAuthenticatedRefresh()
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            issues: [
              {
                id: 'pub-1',
                title: 'Streetlight outage',
                description: 'Three lights out.',
                category: 'electricity',
                images: [],
                location: {
                  ward: 'Ward 2',
                  approximateLocation: 'Ward 2',
                  googleMapsUrl: null,
                },
                status: 'open',
                priority: 'medium',
                creator: { name: 'Kiran' },
                department: null,
                voteCount: 7,
                createdAt: '2026-12-12T00:00:00.000Z',
                updatedAt: '2026-12-12T00:00:00.000Z',
              },
            ],
            pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            issues: [],
            pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
          },
        }),
      );

    renderCitizenRoute('/issues');

    await waitFor(() => {
      expect(screen.getByText('Streetlight outage')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Filter by Category/i), {
      target: { value: 'water' },
    });

    await waitFor(() => {
      expect(
        screen.getByText(/No issues match the selected filters/i),
      ).toBeInTheDocument();
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('category=water'),
      expect.any(Object),
    );
  });

  it('supports viewing Issue Details, commenting, upvoting, and removing upvote', async () => {
    mockAuthenticatedRefresh()
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            issue: {
              id: 'det-1',
              title: 'Broken park bench',
              description: 'Bench slats are broken.',
              category: 'parks',
              images: ['/uploads/bench.jpg'],
              location: {
                ward: 'Ward 5',
                approximateLocation: 'Ward 5',
                approximateCoordinates: { lat: 12.97, lng: 77.59 },
                googleMapsUrl: 'https://www.google.com/maps?q=12.97,77.59',
              },
              status: 'open',
              priority: 'low',
              creator: { name: 'Ravi' },
              department: null,
              voteCount: 3,
              createdAt: '2026-12-12T00:00:00.000Z',
              updatedAt: '2026-12-12T00:00:00.000Z',
            },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            comments: [
              {
                id: 'com-1',
                issueId: 'det-1',
                author: { name: 'Ravi', role: 'citizen' },
                content: 'Needs repair before weekend.',
                createdAt: '2026-12-13T00:00:00.000Z',
                updatedAt: '2026-12-13T00:00:00.000Z',
              },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ status: 'ok', data: { activities: [] } }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: { issueId: 'det-1', voteCount: 4 },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: { issueId: 'det-1', voteCount: 3 },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            status: 'ok',
            data: {
              comment: {
                id: 'com-2',
                issueId: 'det-1',
                author: { name: 'Asha Citizen', role: 'citizen' },
                content: 'I saw this yesterday too.',
                createdAt: '2026-12-14T00:00:00.000Z',
                updatedAt: '2026-12-14T00:00:00.000Z',
              },
            },
          },
          201,
        ),
      );

    renderCitizenRoute('/issues/det-1');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Broken park bench' }),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByText('Needs repair before weekend.'),
    ).toBeInTheDocument();

    expect(screen.getByText('3 votes')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /▲ Upvote/i }));
    await waitFor(() => {
      expect(screen.getByText('4 votes')).toBeInTheDocument();
    });
    expect(
      screen.getByRole('button', { name: /Remove Vote/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Remove Vote/i }));
    await waitFor(() => {
      expect(screen.getByText('3 votes')).toBeInTheDocument();
    });
    expect(
      screen.getByRole('button', { name: /▲ Upvote/i }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Add a comment/i), {
      target: { value: 'I saw this yesterday too.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Post Comment/i }));

    await waitFor(() => {
      expect(
        screen.getByText('I saw this yesterday too.'),
      ).toBeInTheDocument();
    });
  });
});
