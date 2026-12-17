import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ComplaintActivityTimeline } from '../../components/ComplaintActivityTimeline';
import { ErrorMessage } from '../../components/ErrorMessage';
import { IssueLocationMap } from '../../components/IssueLocationMap';
import { LoadingIndicator } from '../../components/LoadingIndicator';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import {
  ApiError,
  createIssueCommentRequest,
  fetchIssueActivityRequest,
  fetchIssueByIdRequest,
  fetchIssueCommentsRequest,
  updateIssueStatusRequest,
} from '../../services/api';
import {
  type ComplaintActivityItem,
  ISSUE_STATUS_OPTIONS,
  type IssueComment,
  type IssueItem,
  type IssueStatus,
} from '../../types/issues';
import { formatCategoryLabel, formatShortDate } from '../../utils/formatters';

const ALLOWED_STATUS_TRANSITIONS: Record<IssueStatus, readonly IssueStatus[]> =
  {
    open: ['in_progress', 'resolved', 'closed'],
    in_progress: ['resolved', 'closed'],
    resolved: ['closed', 'in_progress'],
    closed: [],
  };

function formatRoleBadge(role?: string): string {
  if (role === 'admin') return 'Admin';
  if (role === 'department_staff') return 'Department Staff';
  if (role === 'citizen') return 'Citizen';
  return 'User';
}

export function StaffIssueDetailsPage() {
  const { id } = useParams<{ id: string }>();

  const [issue, setIssue] = useState<IssueItem | null>(null);
  const [comments, setComments] = useState<IssueComment[]>([]);
  const [activities, setActivities] = useState<ComplaintActivityItem[]>([]);
  const [isActivityLoading, setIsActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<{ title: string; message: string } | null>(
    null,
  );

  const [selectedStatus, setSelectedStatus] = useState<IssueStatus | ''>('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

  const [commentText, setCommentText] = useState('');
  const [isCommenting, setIsCommenting] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  const syncStatusFromIssue = useCallback((loadedIssue: IssueItem) => {
    const allowed = ALLOWED_STATUS_TRANSITIONS[loadedIssue.status];
    setSelectedStatus(allowed[0] ?? '');
  }, []);

  const loadPageData = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const [issueRes, commentsRes] = await Promise.all([
        fetchIssueByIdRequest(id),
        fetchIssueCommentsRequest(id),
      ]);
      setIssue(issueRes.issue);
      setComments(commentsRes.comments);
      syncStatusFromIssue(issueRes.issue);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.statusCode === 403) {
          setError({
            title: 'Access Denied',
            message:
              err.message ||
              'You do not have permission to view this department issue.',
          });
        } else if (err.statusCode === 404) {
          setError({
            title: 'Issue Not Found',
            message: err.message || 'The requested issue could not be found.',
          });
        } else {
          setError({
            title: 'Unable to Load Issue',
            message: err.message,
          });
        }
      } else {
        setError({
          title: 'Unable to Load Issue',
          message: 'Unable to load issue details.',
        });
      }
    } finally {
      setIsLoading(false);
    }
  }, [id, syncStatusFromIssue]);

  const loadActivity = useCallback(async () => {
    if (!id) return;
    setIsActivityLoading(true);
    setActivityError(null);
    try {
      const res = await fetchIssueActivityRequest(id);
      setActivities(res.activities ?? []);
    } catch (err) {
      setActivityError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load complaint activity.',
      );
    } finally {
      setIsActivityLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadPageData();
    void loadActivity();
  }, [loadPageData, loadActivity]);

  async function handleStatusSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!issue || !selectedStatus) return;

    setStatusError(null);
    setStatusSuccess(null);

    const allowedNext = ALLOWED_STATUS_TRANSITIONS[issue.status];
    if (!allowedNext.includes(selectedStatus)) {
      setStatusError(
        `Cannot transition from ${issue.status} to ${selectedStatus}.`,
      );
      return;
    }

    setIsUpdatingStatus(true);
    try {
      const { issue: updated } = await updateIssueStatusRequest(
        issue.id,
        selectedStatus,
      );
      setIssue(updated);
      syncStatusFromIssue(updated);
      setStatusSuccess('Issue status updated.');
      void loadActivity();
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 409 && id) {
        try {
          const latest = await fetchIssueByIdRequest(id);
          setIssue(latest.issue);
          syncStatusFromIssue(latest.issue);
          setStatusError(
            'This issue was updated elsewhere. The latest state has been loaded—please review before retrying.',
          );
        } catch {
          setStatusError(
            'This issue changed elsewhere. Please refresh and retry.',
          );
        }
      } else {
        setStatusError(
          err instanceof ApiError
            ? err.message
            : 'Unable to update issue status.',
        );
      }
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  async function handleAddComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!issue || issue.status === 'closed') return;

    setCommentError(null);

    const trimmed = commentText.trim();
    if (!trimmed) {
      setCommentError('Please enter a progress comment.');
      return;
    }

    setIsCommenting(true);
    try {
      await createIssueCommentRequest(issue.id, trimmed);
      setCommentText('');
      const refreshed = await fetchIssueCommentsRequest(issue.id);
      setComments(refreshed.comments);
      void loadActivity();
    } catch (err) {
      setCommentError(
        err instanceof ApiError ? err.message : 'Unable to post comment.',
      );
    } finally {
      setIsCommenting(false);
    }
  }

  const allowedNextStatuses = issue
    ? ALLOWED_STATUS_TRANSITIONS[issue.status]
    : [];
  const isClosed = issue?.status === 'closed';

  const latitude =
    issue?.location.latitude ?? issue?.location.coordinates?.lat ?? null;
  const longitude =
    issue?.location.longitude ?? issue?.location.coordinates?.lng ?? null;

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-blue-50/40 via-white to-slate-50/60 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/staff/issues"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800"
          >
            ← Back to Department Queue
          </Link>
        </div>

        {isLoading ? (
          <LoadingIndicator label="Loading issue details..." />
        ) : error ? (
          <div className="space-y-4 rounded-2xl border border-rose-200 bg-white p-6 shadow-xs">
            <ErrorMessage title={error.title} message={error.message} />
            <div className="flex flex-wrap gap-3">
              <Button type="button" onClick={() => void loadPageData()}>
                Retry
              </Button>
              <Link
                to="/staff/issues"
                className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Return to Queue
              </Link>
            </div>
          </div>
        ) : !issue ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <ErrorMessage
              title="Issue Not Found"
              message="The requested issue could not be found."
            />
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <section className="rounded-2xl border border-blue-100 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={issue.status} />
                  <PriorityBadge priority={issue.priority} />
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {formatCategoryLabel(issue.category)}
                  </span>
                </div>

                <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
                  {issue.title}
                </h1>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {issue.description}
                </p>

                <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Reported By
                    </dt>
                    <dd className="mt-1 font-medium text-slate-900">
                      {issue.creator?.name ?? 'Unknown'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Department
                    </dt>
                    <dd className="mt-1 font-medium text-slate-900">
                      {issue.department
                        ? `${issue.department.name} (${issue.department.code})`
                        : 'Unassigned'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Assigned Staff
                    </dt>
                    <dd className="mt-1 font-medium text-slate-900">
                      {issue.assignee?.name ?? 'Unassigned'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Citizen Upvotes
                    </dt>
                    <dd className="mt-1 font-medium text-slate-900">
                      {issue.voteCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Created Date
                    </dt>
                    <dd className="mt-1 font-medium text-slate-900">
                      {formatShortDate(issue.createdAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Last Updated
                    </dt>
                    <dd className="mt-1 font-medium text-slate-900">
                      {formatShortDate(issue.updatedAt)}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
                <h2 className="text-base font-bold text-slate-900">
                  Location Details
                </h2>
                <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Address
                    </dt>
                    <dd className="mt-1 text-slate-800">
                      {issue.location.address ??
                        issue.location.approximateLocation ??
                        'Not provided'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Ward
                    </dt>
                    <dd className="mt-1 text-slate-800">
                      {issue.location.ward ?? 'Not specified'}
                    </dd>
                  </div>
                  {latitude !== null && longitude !== null && (
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Coordinates
                      </dt>
                      <dd className="mt-1 font-mono text-xs text-slate-700">
                        {latitude}, {longitude}
                      </dd>
                    </div>
                  )}
                </dl>
                <div className="mt-4">
                  <IssueLocationMap
                    location={issue.location}
                    title={issue.title}
                  />
                </div>
              </section>

              {issue.images.length > 0 && (
                <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
                  <h2 className="text-base font-bold text-slate-900">
                    Uploaded Images ({issue.images.length})
                  </h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {issue.images.map((imageUrl, index) => (
                      <a
                        key={imageUrl}
                        href={imageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                      >
                        <img
                          src={imageUrl}
                          alt={`Issue attachment ${index + 1}`}
                          className="h-48 w-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </section>
              )}

              <ComplaintActivityTimeline
                activities={activities}
                isLoading={isActivityLoading}
                error={activityError}
                onRetry={() => void loadActivity()}
              />

              <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
                <h2 className="text-base font-bold text-slate-900">
                  Progress Comments ({comments.length})
                </h2>

                {comments.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">
                    No comments posted yet.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {comments.map((comment) => (
                      <li
                        key={comment.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {comment.author?.name ?? 'User'}
                            </span>
                            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                              {formatRoleBadge(comment.author?.role)}
                            </span>
                          </div>
                          <span className="text-xs text-slate-500">
                            {formatShortDate(comment.createdAt)}
                          </span>
                        </div>
                        <p className="mt-2 whitespace-pre-line text-sm text-slate-700">
                          {comment.content}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}

                <form onSubmit={handleAddComment} className="mt-5 space-y-3">
                  <ErrorMessage title="Comment failed" message={commentError} />

                  <div className="space-y-1.5">
                    <label
                      htmlFor="staff-comment-input"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Add Progress Comment
                    </label>
                    <textarea
                      id="staff-comment-input"
                      rows={3}
                      disabled={isClosed || isCommenting}
                      placeholder={
                        isClosed
                          ? 'Commenting is disabled on closed issues.'
                          : 'Share inspection notes or resolution progress...'
                      }
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </div>

                  {isClosed && (
                    <p className="text-xs font-medium text-slate-500">
                      This issue is closed. New comments cannot be added.
                    </p>
                  )}

                  <Button
                    type="submit"
                    disabled={isClosed}
                    isLoading={isCommenting}
                  >
                    Post Comment
                  </Button>
                </form>
              </section>
            </div>

            <aside className="space-y-6">
              <section className="rounded-2xl border border-blue-100 bg-white p-6 shadow-xs">
                <h2 className="text-base font-bold text-slate-900">
                  Update Issue Status
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Move this complaint through its permitted resolution stages.
                </p>

                {statusSuccess && (
                  <p
                    role="status"
                    className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
                  >
                    {statusSuccess}
                  </p>
                )}

                <div className="mt-4">
                  <ErrorMessage title="Status update failed" message={statusError} />
                </div>

                {allowedNextStatuses.length === 0 ? (
                  <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs font-medium text-slate-600">
                    This issue is closed. No further status transitions are
                    permitted.
                  </p>
                ) : (
                  <form onSubmit={handleStatusSubmit} className="mt-4 space-y-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="staff-status-select"
                        className="block text-sm font-medium text-slate-700"
                      >
                        Next Status
                      </label>
                      <select
                        id="staff-status-select"
                        value={selectedStatus}
                        onChange={(e) =>
                          setSelectedStatus(e.target.value as IssueStatus)
                        }
                        className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
                      >
                        {allowedNextStatuses.map((statusValue) => {
                          const option = ISSUE_STATUS_OPTIONS.find(
                            (opt) => opt.value === statusValue,
                          );
                          return (
                            <option key={statusValue} value={statusValue}>
                              {option?.label ?? statusValue}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <Button
                      type="submit"
                      className="w-full"
                      isLoading={isUpdatingStatus}
                    >
                      Update Status
                    </Button>
                  </form>
                )}
              </section>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
