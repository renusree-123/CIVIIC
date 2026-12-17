import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { ComplaintActivityTimeline } from '../components/ComplaintActivityTimeline';
import { AuthProvider } from '../context/AuthContext';
import { clearAccessToken } from '../services/api';
import type { ComplaintActivityItem } from '../types/issues';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const SAMPLE_ACTIVITIES: ComplaintActivityItem[] = [
  {
    id: 'a1',
    issueId: 'issue-1',
    actionType: 'complaint_created',
    description: 'Complaint submitted',
    performedBy: { name: 'Asha Citizen', role: 'citizen' },
    timestamp: '2026-02-10T08:00:00.000Z',
    metadata: { status: 'open' },
  },
  {
    id: 'a2',
    issueId: 'issue-1',
    actionType: 'department_assigned',
    description: 'Assigned to Roads & Infrastructure (ROADS)',
    performedBy: { name: 'Meera Admin', role: 'admin' },
    timestamp: '2026-02-10T09:00:00.000Z',
    metadata: { departmentName: 'Roads & Infrastructure' },
  },
  {
    id: 'a3',
    issueId: 'issue-1',
    actionType: 'staff_assigned',
    description: 'Assigned to staff member Ravi Staff',
    performedBy: { name: 'Meera Admin', role: 'admin' },
    timestamp: '2026-02-10T09:05:00.000Z',
    metadata: { assigneeName: 'Ravi Staff' },
  },
  {
    id: 'a4',
    issueId: 'issue-1',
    actionType: 'status_changed',
    description: 'Status changed from Open to In Progress',
    performedBy: { name: 'Ravi Staff', role: 'department_staff' },
    timestamp: '2026-02-10T10:00:00.000Z',
    metadata: { fromStatus: 'open', toStatus: 'in_progress' },
  },
  {
    id: 'a5',
    issueId: 'issue-1',
    actionType: 'staff_progress_update',
    description: 'Department staff posted a progress update',
    performedBy: { name: 'Ravi Staff', role: 'department_staff' },
    timestamp: '2026-02-10T11:00:00.000Z',
    metadata: {},
  },
  {
    id: 'a6',
    issueId: 'issue-1',
    actionType: 'complaint_resolved',
    description: 'Complaint marked as Resolved',
    performedBy: { name: 'Ravi Staff', role: 'department_staff' },
    timestamp: '2026-02-10T15:00:00.000Z',
    metadata: { fromStatus: 'in_progress', toStatus: 'resolved' },
  },
  {
    id: 'a7',
    issueId: 'issue-1',
    actionType: 'complaint_reopened',
    description: 'Complaint reopened (Resolved → In Progress)',
    performedBy: { name: 'Meera Admin', role: 'admin' },
    timestamp: '2026-02-11T08:00:00.000Z',
    metadata: { fromStatus: 'resolved', toStatus: 'in_progress' },
  },
];

const SAMPLE_ISSUE = {
  id: 'issue-1',
  title: 'Pothole near Central Market',
  description: 'Large pothole causing traffic delays.',
  category: 'roads',
  images: [],
  location: { address: 'Central Market', ward: 'Ward 2', googleMapsUrl: null },
  status: 'in_progress',
  priority: 'high',
  creator: { id: 'c1', name: 'Asha Citizen', role: 'citizen' },
  assignee: { id: 's1', name: 'Ravi Staff', role: 'department_staff' },
  department: { id: 'd1', name: 'Roads & Infrastructure', code: 'ROADS' },
  voteCount: 4,
  createdAt: '2026-02-10T08:00:00.000Z',
  updatedAt: '2026-02-11T08:00:00.000Z',
};

describe('ComplaintActivityTimeline', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('renders loading, empty, error with retry, and all activity types', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <ComplaintActivityTimeline activities={[]} isLoading={true} error={null} />,
    );
    expect(screen.getByText('Loading activity timeline...')).toBeInTheDocument();

    rerender(
      <ComplaintActivityTimeline
        activities={[]}
        isLoading={false}
        error="Failed to fetch timeline"
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Failed to fetch timeline',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <ComplaintActivityTimeline activities={[]} isLoading={false} error={null} />,
    );
    expect(
      screen.getByText('No activity recorded for this complaint yet.'),
    ).toBeInTheDocument();

    rerender(
      <ComplaintActivityTimeline
        activities={SAMPLE_ACTIVITIES}
        isLoading={false}
        error={null}
      />,
    );
    expect(screen.getByText('7 events')).toBeInTheDocument();
    expect(screen.getByText('Complaint submitted')).toBeInTheDocument();
    expect(
      screen.getByText('Assigned to Roads & Infrastructure (ROADS)'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Assigned to staff member Ravi Staff'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Status changed from Open to In Progress'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Department staff posted a progress update'),
    ).toBeInTheDocument();
    expect(screen.getByText('Complaint marked as Resolved')).toBeInTheDocument();
    expect(
      screen.getByText('Complaint reopened (Resolved → In Progress)'),
    ).toBeInTheDocument();
  });

  it.each([
    ['citizen', '/issues/issue-1'],
    ['admin', '/admin/issues/issue-1'],
    ['department_staff', '/staff/issues/issue-1'],
  ] as const)(
    'renders activity timeline on %s issue details page',
    async (role, route) => {
      vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.endsWith('/auth/refresh')) {
          return Promise.resolve(
            jsonResponse({
              status: 'ok',
              data: {
                user: {
                  id: 'u1',
                  name: `Test ${role}`,
                  email: `${role}@civiic.gov`,
                  role,
                  departmentId: role === 'department_staff' ? 'd1' : null,
                  phone: null,
                  isActive: true,
                },
                accessToken: 'token-123',
              },
            }),
          );
        }
        if (url.endsWith('/issues/issue-1/activity')) {
          return Promise.resolve(
            jsonResponse({
              status: 'ok',
              data: { activities: SAMPLE_ACTIVITIES.slice(0, 2) },
            }),
          );
        }
        if (url.endsWith('/issues/issue-1/comments')) {
          return Promise.resolve(
            jsonResponse({ status: 'ok', data: { comments: [] } }),
          );
        }
        if (url.endsWith('/issues/issue-1')) {
          return Promise.resolve(
            jsonResponse({ status: 'ok', data: { issue: SAMPLE_ISSUE } }),
          );
        }
        if (url.includes('/admin/departments')) {
          return Promise.resolve(
            jsonResponse({ status: 'ok', data: { departments: [] } }),
          );
        }
        if (url.includes('/admin/staff')) {
          return Promise.resolve(
            jsonResponse({ status: 'ok', data: { staff: [] } }),
          );
        }
        return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
      });

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={[route]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>,
      );

      await waitFor(() => {
        expect(screen.getByText('Activity Timeline')).toBeInTheDocument();
      });
      await waitFor(() => {
        expect(screen.getByText('Complaint submitted')).toBeInTheDocument();
      });
      expect(
        screen.getByText('Assigned to Roads & Infrastructure (ROADS)'),
      ).toBeInTheDocument();
    },
  );
});
