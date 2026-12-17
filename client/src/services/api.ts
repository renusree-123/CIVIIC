import { clientEnv } from '../config/env';
import type {
  AdminDepartmentResponse,
  AdminDepartmentsResponse,
  AdminStaffMemberResponse,
  AdminStaffResponse,
  AdminStats,
  CreateDepartmentInput,
  CreateStaffInput,
  UpdateDepartmentInput,
  UpdateStaffInput,
} from '../types/admin';
import type {
  AuthResponseData,
  AuthUser,
  ChangePasswordPayload,
  HealthData,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
} from '../types/auth';
import type {
  CitizenIssueStats,
  ComplaintActivityItem,
  IssueComment,
  IssueItem,
  IssueStatus,
  IssuesListResponse,
  StaffDepartmentStats,
} from '../types/issues';
import type {
  NotificationItem,
  NotificationsListResponse,
} from '../types/notifications';

/**
 * In-memory access token storage.
 * Never persisted to localStorage or sessionStorage.
 */
let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<AuthResponseData> | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function clearAccessToken(): void {
  inMemoryAccessToken = null;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
  }
}

interface ApiEnvelope<T> {
  status: 'ok' | 'error';
  message?: string;
  data?: T;
}

const NON_RETRYABLE_AUTH_PATHS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
]);

async function executeFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<{ response: Response; payload: ApiEnvelope<T> | null }> {
  const headers = new Headers(options.headers);
  if (
    !headers.has('Content-Type') &&
    options.body &&
    !(options.body instanceof FormData)
  ) {
    headers.set('Content-Type', 'application/json');
  }

  if (inMemoryAccessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  } else if (inMemoryAccessToken) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  const response = await fetch(`${clientEnv.VITE_API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    // Non-JSON response
  }

  return { response, payload };
}

/**
 * Single-flight refresh call: deduplicates concurrent refresh attempts so
 * refresh-token rotation never races across parallel requests.
 */
export async function refreshSessionRequest(): Promise<AuthResponseData> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const { response, payload } = await executeFetch<AuthResponseData>(
      '/auth/refresh',
      { method: 'POST' },
    );

    if (!response.ok || payload?.status === 'error' || !payload?.data) {
      clearAccessToken();
      unauthorizedHandler?.();
      throw new ApiError(
        payload?.message || `Session refresh failed (${response.status})`,
        response.status,
      );
    }

    setAccessToken(payload.data.accessToken);
    return payload.data;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  allowRefreshRetry = true,
): Promise<T> {
  const { response, payload } = await executeFetch<T>(path, options);

  if (
    response.status === 401 &&
    allowRefreshRetry &&
    !NON_RETRYABLE_AUTH_PATHS.has(path)
  ) {
    await refreshSessionRequest();
    return apiRequest<T>(path, options, false);
  }

  if (!response.ok || payload?.status === 'error') {
    const message =
      payload?.message || `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status);
  }

  return (payload?.data ?? payload) as T;
}

export async function loginRequest(
  credentials: LoginPayload,
): Promise<AuthResponseData> {
  return apiRequest<AuthResponseData>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export async function registerRequest(
  payload: RegisterPayload,
): Promise<AuthResponseData> {
  return apiRequest<AuthResponseData>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchMeRequest(): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>('/auth/me', {
    method: 'GET',
  });
}

export async function updateProfileRequest(
  payload: UpdateProfilePayload,
): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function changePasswordRequest(
  payload: ChangePasswordPayload,
): Promise<{ accessToken?: string }> {
  return apiRequest<{ accessToken?: string }>('/auth/password', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function logoutRequest(): Promise<void> {
  await apiRequest<{ message: string }>('/auth/logout', {
    method: 'POST',
  });
}

export async function fetchHealthRequest(
  signal?: AbortSignal,
): Promise<HealthData> {
  const response = await fetch(`${clientEnv.VITE_API_BASE_URL}/health`, {
    signal,
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as HealthData;
}

export interface IssueQueryParams {
  page?: number;
  limit?: number;
  status?: string;
  category?: string;
  priority?: string;
  departmentId?: string;
  search?: string;
  assignedToMe?: boolean;
}

function buildIssueQueryString(params: IssueQueryParams = {}): string {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.status) searchParams.set('status', params.status);
  if (params.category) searchParams.set('category', params.category);
  if (params.priority) searchParams.set('priority', params.priority);
  if (params.departmentId) searchParams.set('departmentId', params.departmentId);
  if (params.search) searchParams.set('search', params.search);
  if (params.assignedToMe !== undefined) {
    searchParams.set('assignedToMe', String(params.assignedToMe));
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

export async function createIssueRequest(
  formData: FormData,
): Promise<{ issue: IssueItem }> {
  return apiRequest<{ issue: IssueItem }>('/issues', {
    method: 'POST',
    body: formData,
  });
}

export async function fetchMyIssuesRequest(
  params: IssueQueryParams = {},
): Promise<IssuesListResponse> {
  return apiRequest<IssuesListResponse>(
    `/issues/my${buildIssueQueryString(params)}`,
    { method: 'GET' },
  );
}

export async function fetchMyIssueStatsRequest(): Promise<CitizenIssueStats> {
  return apiRequest<CitizenIssueStats>('/issues/my/stats', {
    method: 'GET',
  });
}

export async function fetchPublicIssuesRequest(
  params: IssueQueryParams = {},
): Promise<IssuesListResponse> {
  return apiRequest<IssuesListResponse>(
    `/issues${buildIssueQueryString(params)}`,
    { method: 'GET' },
  );
}

export async function fetchDepartmentIssuesRequest(
  params: IssueQueryParams = {},
): Promise<IssuesListResponse> {
  return apiRequest<IssuesListResponse>(
    `/issues/department${buildIssueQueryString(params)}`,
    { method: 'GET' },
  );
}

export async function fetchDepartmentIssueStatsRequest(): Promise<StaffDepartmentStats> {
  return apiRequest<StaffDepartmentStats>('/issues/department/stats', {
    method: 'GET',
  });
}

export async function fetchIssueByIdRequest(
  id: string,
): Promise<{ issue: IssueItem }> {
  return apiRequest<{ issue: IssueItem }>(`/issues/${id}`, {
    method: 'GET',
  });
}

export async function fetchIssueCommentsRequest(
  id: string,
): Promise<{ comments: IssueComment[] }> {
  return apiRequest<{ comments: IssueComment[] }>(`/issues/${id}/comments`, {
    method: 'GET',
  });
}

export async function fetchIssueActivityRequest(
  id: string,
): Promise<{ activities: ComplaintActivityItem[] }> {
  return apiRequest<{ activities: ComplaintActivityItem[] }>(
    `/issues/${id}/activity`,
    { method: 'GET' },
  );
}

export async function createIssueCommentRequest(
  id: string,
  content: string,
): Promise<{ comment: IssueComment }> {
  return apiRequest<{ comment: IssueComment }>(`/issues/${id}/comments`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
}

export async function upvoteIssueRequest(
  id: string,
): Promise<{ issueId: string; voteCount: number }> {
  return apiRequest<{ issueId: string; voteCount: number }>(
    `/issues/${id}/upvote`,
    { method: 'POST' },
  );
}

export async function removeUpvoteIssueRequest(
  id: string,
): Promise<{ issueId: string; voteCount: number }> {
  return apiRequest<{ issueId: string; voteCount: number }>(
    `/issues/${id}/upvote`,
    { method: 'DELETE' },
  );
}

export async function fetchAdminStatsRequest(): Promise<AdminStats> {
  return apiRequest<AdminStats>('/admin/stats', {
    method: 'GET',
  });
}

export async function fetchAdminDepartmentsRequest(
  activeOnly?: boolean,
): Promise<AdminDepartmentsResponse> {
  const searchParams = new URLSearchParams();
  if (activeOnly !== undefined) {
    searchParams.set('activeOnly', String(activeOnly));
  }
  const qs = searchParams.toString();
  return apiRequest<AdminDepartmentsResponse>(
    `/admin/departments${qs ? `?${qs}` : ''}`,
    { method: 'GET' },
  );
}

export async function fetchAdminStaffRequest(params?: {
  activeOnly?: boolean;
  departmentId?: string;
}): Promise<AdminStaffResponse> {
  const searchParams = new URLSearchParams();
  if (params?.activeOnly !== undefined) {
    searchParams.set('activeOnly', String(params.activeOnly));
  }
  if (params?.departmentId) {
    searchParams.set('departmentId', params.departmentId);
  }
  const qs = searchParams.toString();
  return apiRequest<AdminStaffResponse>(
    `/admin/staff${qs ? `?${qs}` : ''}`,
    { method: 'GET' },
  );
}

export async function updateIssueStatusRequest(
  issueId: string,
  status: IssueStatus,
): Promise<{ issue: IssueItem }> {
  return apiRequest<{ issue: IssueItem }>(`/issues/${issueId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function assignIssueRequest(
  issueId: string,
  departmentId: string,
  assigneeId?: string | null,
): Promise<{ issue: IssueItem }> {
  return apiRequest<{ issue: IssueItem }>(`/issues/${issueId}/assign`, {
    method: 'PATCH',
    body: JSON.stringify({
      departmentId,
      ...(assigneeId !== undefined ? { assigneeId } : {}),
    }),
  });
}

export async function deleteIssueCommentRequest(
  issueId: string,
  commentId: string,
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(
    `/issues/${issueId}/comments/${commentId}`,
    { method: 'DELETE' },
  );
}

export async function createDepartmentRequest(
  data: CreateDepartmentInput,
): Promise<AdminDepartmentResponse> {
  return apiRequest<AdminDepartmentResponse>('/admin/departments', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateDepartmentRequest(
  id: string,
  data: UpdateDepartmentInput,
): Promise<AdminDepartmentResponse> {
  return apiRequest<AdminDepartmentResponse>(`/admin/departments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function createStaffRequest(
  data: CreateStaffInput,
): Promise<AdminStaffMemberResponse> {
  return apiRequest<AdminStaffMemberResponse>('/admin/staff', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateStaffRequest(
  id: string,
  data: UpdateStaffInput,
): Promise<AdminStaffMemberResponse> {
  return apiRequest<AdminStaffMemberResponse>(`/admin/staff/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function fetchNotificationsRequest(params?: {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
}): Promise<NotificationsListResponse> {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.limit) searchParams.set('limit', String(params.limit));
  if (params?.unreadOnly !== undefined) {
    searchParams.set('unreadOnly', String(params.unreadOnly));
  }
  const qs = searchParams.toString();
  return apiRequest<NotificationsListResponse>(
    `/notifications${qs ? `?${qs}` : ''}`,
    { method: 'GET' },
  );
}

export async function markNotificationReadRequest(
  id: string,
): Promise<{ notification: NotificationItem; unreadCount: number }> {
  return apiRequest<{ notification: NotificationItem; unreadCount: number }>(
    `/notifications/${id}/read`,
    { method: 'PATCH' },
  );
}

export async function markAllNotificationsReadRequest(): Promise<{
  updatedCount: number;
  unreadCount: number;
}> {
  return apiRequest<{ updatedCount: number; unreadCount: number }>(
    '/notifications/read-all',
    { method: 'PATCH' },
  );
}

export interface NotificationStreamHandlers {
  signal: AbortSignal;
  onConnected?: () => void;
  onNotification: (payload: {
    notification: NotificationItem;
    unreadCount: number;
  }) => void;
}

/**
 * Connects to GET /api/v1/notifications/stream using fetch + Bearer auth + ReadableStream
 * so long-lived JWTs are never placed in query parameters.
 */
export async function subscribeToNotificationsStream({
  signal,
  onConnected,
  onNotification,
}: NotificationStreamHandlers): Promise<void> {
  const openStream = async (): Promise<Response> => {
    const headers = new Headers({ Accept: 'text/event-stream' });
    if (inMemoryAccessToken) {
      headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
    }
    return fetch(`${clientEnv.VITE_API_BASE_URL}/notifications/stream`, {
      method: 'GET',
      headers,
      credentials: 'include',
      signal,
    });
  };

  let response = await openStream();

  if (response.status === 401) {
    try {
      await refreshSessionRequest();
      response = await openStream();
    } catch (err) {
      clearAccessToken();
      unauthorizedHandler?.();
      throw err;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      `Notification stream failed (HTTP ${response.status})`,
      response.status,
    );
  }

  if (!response.body || typeof response.body.getReader !== 'function') {
    throw new Error('ReadableStream is not supported for SSE');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const processFrame = (rawFrame: string) => {
    const lines = rawFrame.split(/\r?\n/);
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice('event:'.length).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice('data:'.length).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');

    try {
      const parsed = JSON.parse(rawData) as unknown;
      if (eventName === 'connected') {
        onConnected?.();
      } else if (
        eventName === 'notification' &&
        typeof parsed === 'object' &&
        parsed !== null &&
        'notification' in parsed
      ) {
        onNotification(
          parsed as { notification: NotificationItem; unreadCount: number },
        );
      }
    } catch {
      // Ignore malformed SSE JSON frames
    }
  };

  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? '';

      for (const frame of frames) {
        if (frame.trim()) {
          processFrame(frame);
        }
      }
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      // Ignore cancel errors on closed streams
    }
  }
}
