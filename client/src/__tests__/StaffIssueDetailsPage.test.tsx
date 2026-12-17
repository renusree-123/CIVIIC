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

const SAMPLE_ISSUE = {
  id: 'issue-1',
  title: 'Burst water pipe on Oak Street',
  description: 'Water flooding the sidewalk since early morning.',
  category: 'water',
  images: ['/uploads/pipe-1.jpg', '/uploads/pipe-2.jpg'],
  location: {
    address: '42 Oak Street',
    ward: 'Ward 7',
    latitude: 12.9716,
    longitude: 77.5946,
    coordinates: { lat: 12.9716, lng: 77.5946 },
    googleMapsUrl: 'https://www.google.com/maps?q=12.9716,77.5946',
  },
  status: 'open',
  priority: 'high',
  creator: { id: 'c1', name: 'Asha Citizen', role: 'citizen' },
  assignee: { id: 'staff-1', name: 'Ravi Staff', role: 'department_staff' },
  department: { id: 'd1', name: 'Water Supply', code: 'WATER' },
  voteCount: 19,
  createdAt: '2026-02-10T08:00:00.000Z',
  updatedAt: '2026-02-11T09:30:00.000Z',
};

const SAMPLE_COMMENTS = [
  {
    id: 'cm-1',
    issueId: 'issue-1',
    author: { id: 'c1', name: 'Asha Citizen', role: 'citizen' },
    content: 'Please shut off the main valve soon.',
    createdAt: '2026-02-10T08:15:00.000Z',
    updatedAt: '2026-02-10T08:15:00.000Z',
  },
];

function renderStaffIssueDetails(issueId = 'issue-1') {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[`/staff/issues/${issueId}`]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('StaffIssueDetailsPage', () => {
  beforeEach(() => {
    clearAccessToken();
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('renders issue details, images, exact location, permitted transitions, and updates status', async () => {
    let currentIssue = { ...SAMPLE_ISSUE };

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { user: STAFF_USER, accessToken: 'staff-token' },
          }),
        );
      }
      if (url.endsWith('/issues/issue-1') && method === 'GET') {
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { issue: currentIssue } }),
        );
      }
      if (url.endsWith('/issues/issue-1/comments') && method === 'GET') {
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { comments: SAMPLE_COMMENTS } }),
        );
      }
      if (url.endsWith('/issues/issue-1/status') && method === 'PATCH') {
        const body = JSON.parse(String(init?.body)) as { status: string };
        currentIssue = { ...currentIssue, status: body.status };
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { issue: currentIssue } }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderStaffIssueDetails();

    await waitFor(() => {
      expect(
        screen.getByText('Burst water pipe on Oak Street'),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByText('Water flooding the sidewalk since early morning.'),
    ).toBeInTheDocument();
    expect(screen.getByText('42 Oak Street')).toBeInTheDocument();
    expect(screen.getByText('Ward 7')).toBeInTheDocument();
    expect(screen.getByText('12.9716, 77.5946')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Open in OpenStreetMap/i }),
    ).toHaveAttribute(
      'href',
      'https://www.openstreetmap.org/?mlat=12.9716&mlon=77.5946#map=16/12.9716/77.5946',
    );
    expect(screen.getByText('Water Supply (WATER)')).toBeInTheDocument();
    expect(screen.getByText('19')).toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(2);

    // No admin assignment or comment delete controls
    expect(
      screen.queryByRole('button', { name: /Assign/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Delete/i }),
    ).not.toBeInTheDocument();

    // Permitted transitions for 'open': in_progress, resolved, closed
    const statusSelect = screen.getByLabelText('Next Status');
    const optionValues = Array.from(statusSelect.querySelectorAll('option')).map(
      (opt) => opt.getAttribute('value'),
    );
    expect(optionValues).toEqual(['in_progress', 'resolved', 'closed']);

    fireEvent.change(statusSelect, { target: { value: 'in_progress' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Status' }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'Issue status updated.',
      );
    });

    // Now permitted transitions for 'in_progress': resolved, closed
    const nextOptionValues = Array.from(
      screen.getByLabelText('Next Status').querySelectorAll('option'),
    ).map((opt) => opt.getAttribute('value'));
    expect(nextOptionValues).toEqual(['resolved', 'closed']);
  });

  it('recovers from 409 conflict on status update by refetching latest issue', async () => {
    let issueGetCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { user: STAFF_USER, accessToken: 'staff-token' },
          }),
        );
      }
      if (url.endsWith('/issues/issue-1') && method === 'GET') {
        issueGetCalls += 1;
        const issue =
          issueGetCalls === 1
            ? SAMPLE_ISSUE
            : { ...SAMPLE_ISSUE, status: 'resolved' };
        return Promise.resolve(jsonResponse({ status: 'ok', data: { issue } }));
      }
      if (url.endsWith('/issues/issue-1/comments') && method === 'GET') {
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { comments: [] } }),
        );
      }
      if (url.endsWith('/issues/issue-1/status') && method === 'PATCH') {
        return Promise.resolve(
          jsonResponse({ status: 'error', message: 'Conflict' }, 409),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderStaffIssueDetails();

    await waitFor(() => {
      expect(
        screen.getByText('Burst water pipe on Oak Street'),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Update Status' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'This issue was updated elsewhere.',
      );
    });
    expect(issueGetCalls).toBe(2);
    expect(screen.getByText('Resolved')).toBeInTheDocument();
  });

  it('renders comments, creates comment and refreshes list, and retains text on error', async () => {
    const comments = [...SAMPLE_COMMENTS];
    let failNextComment = true;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { user: STAFF_USER, accessToken: 'staff-token' },
          }),
        );
      }
      if (url.endsWith('/issues/issue-1') && method === 'GET') {
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { issue: SAMPLE_ISSUE } }),
        );
      }
      if (url.endsWith('/issues/issue-1/comments') && method === 'GET') {
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { comments } }),
        );
      }
      if (url.endsWith('/issues/issue-1/comments') && method === 'POST') {
        if (failNextComment) {
          return Promise.resolve(
            jsonResponse({ status: 'error', message: 'Comment rejected' }, 400),
          );
        }
        const body = JSON.parse(String(init?.body)) as { content: string };
        const created = {
          id: 'cm-2',
          issueId: 'issue-1',
          author: {
            id: 'staff-1',
            name: 'Ravi Staff',
            role: 'department_staff',
          },
          content: body.content,
          createdAt: '2026-02-11T10:00:00.000Z',
          updatedAt: '2026-02-11T10:00:00.000Z',
        };
        comments.push(created);
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { comment: created } }, 201),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderStaffIssueDetails();

    await waitFor(() => {
      expect(
        screen.getByText('Please shut off the main valve soon.'),
      ).toBeInTheDocument();
    });

    const textarea = screen.getByLabelText('Add Progress Comment');
    fireEvent.change(textarea, {
      target: { value: 'Crew dispatched to Oak Street.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Post Comment' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Comment rejected');
    });
    expect(textarea).toHaveValue('Crew dispatched to Oak Street.');

    failNextComment = false;
    fireEvent.click(screen.getByRole('button', { name: 'Post Comment' }));

    await waitFor(() => {
      expect(
        screen.getByText('Crew dispatched to Oak Street.'),
      ).toBeInTheDocument();
    });
    expect(textarea).toHaveValue('');
  });

  it('disables commenting and status updates when issue is closed', async () => {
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
      if (url.endsWith('/issues/issue-1')) {
        return Promise.resolve(
          jsonResponse({
            status: 'ok',
            data: { issue: { ...SAMPLE_ISSUE, status: 'closed' } },
          }),
        );
      }
      if (url.endsWith('/issues/issue-1/comments')) {
        return Promise.resolve(
          jsonResponse({ status: 'ok', data: { comments: [] } }),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderStaffIssueDetails();

    await waitFor(() => {
      expect(
        screen.getByText(
          'This issue is closed. No further status transitions are permitted.',
        ),
      ).toBeInTheDocument();
    });

    expect(screen.getByLabelText('Add Progress Comment')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Post Comment' })).toBeDisabled();
  });

  it('renders 403 and 404 error states clearly', async () => {
    let statusToReturn = 403;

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
      if (url.includes('/issues/issue-1')) {
        return Promise.resolve(
          jsonResponse(
            {
              status: 'error',
              message:
                statusToReturn === 403 ? 'Forbidden issue' : 'Issue not found',
            },
            statusToReturn,
          ),
        );
      }
      return Promise.resolve(jsonResponse({ status: 'ok', data: {} }));
    });

    renderStaffIssueDetails();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Access Denied');
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Forbidden issue');

    statusToReturn = 404;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Issue Not Found');
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Issue not found');
  });

  it('prevents non-staff users from accessing /staff/issues/:id', async () => {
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

    renderStaffIssueDetails();

    await waitFor(() => {
      expect(
        screen.queryByText('Update Issue Status'),
      ).not.toBeInTheDocument();
    });
  });
});
