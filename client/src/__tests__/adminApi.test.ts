import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  assignIssueRequest,
  clearAccessToken,
  deleteIssueCommentRequest,
  fetchAdminDepartmentsRequest,
  fetchAdminStaffRequest,
  fetchPublicIssuesRequest,
  setAccessToken,
  updateIssueStatusRequest,
} from '../services/api';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Admin API Client Methods', () => {
  beforeEach(() => {
    setAccessToken('admin-test-token');
  });

  afterEach(() => {
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('fetches admin departments with optional activeOnly parameter', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: {
            departments: [
              {
                id: 'd1',
                name: 'Roads & Infrastructure',
                code: 'ROADS',
                description: 'Road maintenance',
                slaHours: 72,
                isActive: true,
              },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'ok',
          data: { departments: [] },
        }),
      );

    const activeRes = await fetchAdminDepartmentsRequest();
    expect(activeRes.departments).toHaveLength(1);
    expect(activeRes.departments[0].code).toBe('ROADS');
    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      '/api/v1/admin/departments',
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );

    await fetchAdminDepartmentsRequest(false);
    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      '/api/v1/admin/departments?activeOnly=false',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('fetches admin staff and filters by departmentId and activeOnly', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        status: 'ok',
        data: {
          staff: [
            {
              id: 's1',
              name: 'Ravi Staff',
              email: 'ravi@example.com',
              departmentId: 'd1',
              isActive: true,
            },
          ],
        },
      }),
    );

    const res = await fetchAdminStaffRequest({
      activeOnly: true,
      departmentId: 'd1',
    });

    expect(res.staff).toHaveLength(1);
    expect(res.staff[0].name).toBe('Ravi Staff');
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/admin/staff?activeOnly=true&departmentId=d1',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('passes priority and departmentId filters in fetchPublicIssuesRequest', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        status: 'ok',
        data: {
          issues: [],
          pagination: { page: 2, limit: 15, total: 0, totalPages: 0 },
        },
      }),
    );

    await fetchPublicIssuesRequest({
      page: 2,
      limit: 15,
      status: 'open',
      category: 'roads',
      priority: 'high',
      departmentId: 'dept-1',
      search: 'pothole',
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/issues?page=2&limit=15&status=open&category=roads&priority=high&departmentId=dept-1&search=pothole',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('updates issue status via PATCH /api/v1/issues/:id/status', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        status: 'ok',
        data: {
          issue: { id: 'i1', status: 'in_progress' },
        },
      }),
    );

    const res = await updateIssueStatusRequest('i1', 'in_progress');
    expect(res.issue.status).toBe('in_progress');
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/issues/i1/status',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ status: 'in_progress' }),
      }),
    );
  });

  it('assigns issue to department and optional staff via PATCH /api/v1/issues/:id/assign', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        status: 'ok',
        data: {
          issue: {
            id: 'i1',
            department: { id: 'd1', name: 'Roads', code: 'ROADS' },
            assignee: { id: 's1', name: 'Ravi Staff', role: 'department_staff' },
          },
        },
      }),
    );

    const res = await assignIssueRequest('i1', 'd1', 's1');
    expect(res.issue.department?.id).toBe('d1');
    expect(res.issue.assignee?.id).toBe('s1');
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/issues/i1/assign',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ departmentId: 'd1', assigneeId: 's1' }),
      }),
    );
  });

  it('deletes an issue comment via DELETE /api/v1/issues/:id/comments/:commentId', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        status: 'ok',
        message: 'Comment removed',
      }),
    );

    const res = await deleteIssueCommentRequest('i1', 'c1');
    expect(res.message).toBe('Comment removed');
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/issues/i1/comments/c1',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('throws ApiError with backend message on failed requests', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse(
        {
          status: 'error',
          message: 'Conflict: issue was modified concurrently',
        },
        409,
      ),
    );

    await expect(updateIssueStatusRequest('i1', 'resolved')).rejects.toEqual(
      expect.objectContaining({
        name: 'ApiError',
        statusCode: 409,
        message: 'Conflict: issue was modified concurrently',
      }),
    );
    expect(new ApiError('test', 400)).toBeInstanceOf(Error);
  });
});
