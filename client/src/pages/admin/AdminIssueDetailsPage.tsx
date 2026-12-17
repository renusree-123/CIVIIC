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
  assignIssueRequest,
  createIssueCommentRequest,
  deleteIssueCommentRequest,
  fetchAdminDepartmentsRequest,
  fetchAdminStaffRequest,
  fetchIssueActivityRequest,
  fetchIssueByIdRequest,
  fetchIssueCommentsRequest,
  updateIssueStatusRequest,
} from '../../services/api';
import type { AdminDepartment, AdminStaff } from '../../types/admin';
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

export function AdminIssueDetailsPage() {
  const { id } = useParams<{ id: string }>();

  const [issue, setIssue] = useState<IssueItem | null>(null);
  const [comments, setComments] = useState<IssueComment[]>([]);
  const [activities, setActivities] = useState<ComplaintActivityItem[]>([]);
  const [isActivityLoading, setIsActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [departments, setDepartments] = useState<AdminDepartment[]>([]);
  const [staffList, setStaffList] = useState<AdminStaff[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDepartmentId, setSelectedDepartmentId] = useState('');
  const [selectedAssigneeId, setSelectedAssigneeId] = useState('');
  const [isLoadingStaff, setIsLoadingStaff] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignSuccess, setAssignSuccess] = useState<string | null>(null);

  const [selectedStatus, setSelectedStatus] = useState<IssueStatus | ''>('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

  const [commentText, setCommentText] = useState('');
  const [isCommenting, setIsCommenting] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(
    null,
  );

  const syncFormStateFromIssue = useCallback((loadedIssue: IssueItem) => {
    setSelectedDepartmentId(loadedIssue.department?.id ?? '');
    setSelectedAssigneeId(loadedIssue.assignee?.id ?? '');
    const nextAllowed = ALLOWED_STATUS_TRANSITIONS[loadedIssue.status];
    setSelectedStatus(nextAllowed[0] ?? '');
  }, []);

  const loadPageData = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const [issueRes, commentsRes, deptRes] = await Promise.all([
        fetchIssueByIdRequest(id),
        fetchIssueCommentsRequest(id),
        fetchAdminDepartmentsRequest(true),
      ]);
      setIssue(issueRes.issue);
      setComments(commentsRes.comments);
      setDepartments(deptRes.departments);
      syncFormStateFromIssue(issueRes.issue);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load complaint details.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [id, syncFormStateFromIssue]);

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

  useEffect(() => {
    if (!selectedDepartmentId) {
      setStaffList([]);
      return;
    }

    let isMounted = true;
    setIsLoadingStaff(true);
    fetchAdminStaffRequest({
      departmentId: selectedDepartmentId,
      activeOnly: true,
    })
      .then((res) => {
        if (isMounted) {
          setStaffList(res.staff);
        }
      })
      .catch(() => {
        if (isMounted) {
          setStaffList([]);
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoadingStaff(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [selectedDepartmentId]);

  async function refreshLatestIssueOnConflict(setMessage: (msg: string) => void) {
    if (!id) return;
    try {
      const latest = await fetchIssueByIdRequest(id);
      setIssue(latest.issue);
      syncFormStateFromIssue(latest.issue);
      setMessage(
        'This complaint was updated by another user. The latest state has been loaded—please review before retrying.',
      );
    } catch {
      setMessage(
        'This complaint was modified concurrently. Please refresh the page and retry.',
      );
    }
  }

  function handleDepartmentChange(nextDeptId: string) {
    setSelectedDepartmentId(nextDeptId);
    setSelectedAssigneeId('');
    setAssignError(null);
    setAssignSuccess(null);
  }

  async function handleAssignSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!issue) return;

    setAssignError(null);
    setAssignSuccess(null);

    if (!selectedDepartmentId) {
      setAssignError('Please select a department to assign this complaint.');
      return;
    }

    if (
      selectedAssigneeId &&
      !staffList.some((member) => member.id === selectedAssigneeId)
    ) {
      setAssignError(
        'Selected staff member does not belong to the chosen department.',
      );
      return;
    }

    setIsAssigning(true);
    try {
      const { issue: updated } = await assignIssueRequest(
        issue.id,
        selectedDepartmentId,
        selectedAssigneeId || null,
      );
      setIssue(updated);
      syncFormStateFromIssue(updated);
      setAssignSuccess('Complaint assignment updated.');
      void loadActivity();
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 409) {
        await refreshLatestIssueOnConflict(setAssignError);
      } else {
        setAssignError(
          err instanceof ApiError
            ? err.message
            : 'Unable to update complaint assignment.',
        );
      }
    } finally {
      setIsAssigning(false);
    }
  }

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
      syncFormStateFromIssue(updated);
      setStatusSuccess('Complaint status updated.');
      void loadActivity();
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 409) {
        await refreshLatestIssueOnConflict(setStatusError);
      } else {
        setStatusError(
          err instanceof ApiError
            ? err.message
            : 'Unable to update complaint status.',
        );
      }
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  async function handleAddComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!issue) return;
    setCommentError(null);

    if (!commentText.trim()) {
      setCommentError('Please enter a comment.');
      return;
    }

    setIsCommenting(true);
    try {
      const { comment } = await createIssueCommentRequest(
        issue.id,
        commentText.trim(),
      );
      setComments((prev) => [...prev, comment]);
      setCommentText('');
    } catch (err) {
      setCommentError(
        err instanceof ApiError ? err.message : 'Unable to post comment.',
      );
    } finally {
      setIsCommenting(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!issue) return;
    setCommentError(null);
    setDeletingCommentId(commentId);
    try {
      await deleteIssueCommentRequest(issue.id, commentId);
      setComments((prev) => prev.filter((item) => item.id !== commentId));
      setConfirmDeleteId(null);
    } catch (err) {
      setCommentError(
        err instanceof ApiError ? err.message : 'Unable to delete comment.',
      );
    } finally {
      setDeletingCommentId(null);
    }
  }

  if (isLoading) {
    return (
      <main className="p-6 sm:p-8">
        <LoadingIndicator label="Loading complaint details..." fullPage />
      </main>
    );
  }

  if (error || !issue) {
    return (
      <main className="p-6 sm:p-8">
        <div className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-rose-200 bg-white p-6 shadow-xs">
          <ErrorMessage
            title="Unable to load complaint"
            message={error ?? 'Complaint not found.'}
          />
          <div className="flex gap-3">
            <Button type="button" onClick={() => void loadPageData()}>
              Retry
            </Button>
            <Link
              to="/admin/issues"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Back to Issue Management
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const allowedNextStatuses = ALLOWED_STATUS_TRANSITIONS[issue.status];
  const coords =
    issue.location.coordinates ?? issue.location.approximateCoordinates;

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-blue-50/40 via-white to-slate-50/60 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center gap-2 text-sm">
          <Link
            to="/admin/issues"
            className="font-semibold text-blue-700 hover:underline"
          >
            Issue Management
          </Link>
          <span className="text-slate-400">/</span>
          <span className="truncate text-slate-600">{issue.title}</span>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Main Complaint Details & Comments */}
          <div className="space-y-6 lg:col-span-8">
            <article className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={issue.status} />
                    <PriorityBadge priority={issue.priority} />
                    <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {formatCategoryLabel(issue.category)}
                    </span>
                  </div>
                  <h1 className="text-2xl font-bold text-slate-900">
                    {issue.title}
                  </h1>
                  <p className="text-xs text-slate-500">
                    Reported {formatShortDate(issue.createdAt)} by{' '}
                    <span className="font-medium text-slate-700">
                      {issue.creator?.name ?? 'Unknown'}
                    </span>
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-center">
                  <p className="text-xs font-medium text-slate-500">Votes</p>
                  <p className="text-lg font-bold text-slate-900">
                    {issue.voteCount}
                  </p>
                </div>
              </div>

              <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {issue.description}
              </p>

              {/* Assignment Summary */}
              <dl className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Assigned Department
                  </dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {issue.department ? issue.department.name : 'Unassigned'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Assigned Staff Member
                  </dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {issue.assignee ? issue.assignee.name : 'Unassigned'}
                  </dd>
                </div>
              </dl>

              {/* Location */}
              <section className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Location Details
                </h2>
                <p className="mt-1 font-medium text-slate-900">
                  {issue.location.address ??
                    issue.location.approximateLocation ??
                    issue.location.ward ??
                    'Not provided'}
                </p>
                {issue.location.ward && (
                  <p className="mt-0.5 text-xs text-slate-600">
                    Ward: {issue.location.ward}
                  </p>
                )}
                {coords && (
                  <p className="mt-1 text-xs text-slate-600">
                    Coordinates: {coords.lat}, {coords.lng}
                  </p>
                )}
                <div className="mt-3">
                  <IssueLocationMap
                    location={issue.location}
                    title={issue.title}
                  />
                </div>
              </section>

              {/* Uploaded Images */}
              {issue.images.length > 0 && (
                <section className="mt-6 space-y-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Uploaded Evidence ({issue.images.length})
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {issue.images.map((src, index) => (
                      <img
                        key={src}
                        src={src}
                        alt={`${issue.title} evidence ${index + 1}`}
                        className="h-40 w-full rounded-xl border border-slate-200 object-cover"
                      />
                    ))}
                  </div>
                </section>
              )}
            </article>

            <ComplaintActivityTimeline
              activities={activities}
              isLoading={isActivityLoading}
              error={activityError}
              onRetry={() => void loadActivity()}
            />

            {/* Comments & Moderation */}
            <section className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <h2 className="text-lg font-semibold text-slate-900">
                Comments &amp; Moderation ({comments.length})
              </h2>

              <ErrorMessage title="Comment error" message={commentError} />

              {comments.length === 0 ? (
                <p className="text-sm text-slate-500">No comments yet.</p>
              ) : (
                <ul className="space-y-3">
                  {comments.map((comment) => (
                    <li
                      key={comment.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800">
                            {comment.author?.name ?? 'User'}
                          </span>
                          {comment.author?.role && (
                            <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                              {comment.author.role}
                            </span>
                          )}
                          <span>{formatShortDate(comment.createdAt)}</span>
                        </div>

                        {confirmDeleteId === comment.id ? (
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="danger"
                              isLoading={deletingCommentId === comment.id}
                              onClick={() => void handleDeleteComment(comment.id)}
                            >
                              Confirm Delete
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(comment.id)}
                            className="font-semibold text-rose-700 hover:text-rose-800 hover:underline"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                      <p className="mt-2 text-sm text-slate-700">
                        {comment.content}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={handleAddComment} className="space-y-3 pt-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-comment-input"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Add Admin Comment
                  </label>
                  <textarea
                    id="admin-comment-input"
                    rows={3}
                    placeholder="Write an official update or moderation note..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  />
                </div>
                <Button type="submit" isLoading={isCommenting}>
                  Post Comment
                </Button>
              </form>
            </section>
          </div>

          {/* Right Column: Assignment & Status Management */}
          <aside className="space-y-6 lg:col-span-4">
            {/* Assignment Card */}
            <section
              aria-label="Assignment controls"
              className="rounded-2xl border border-blue-100 bg-white p-6 shadow-xs"
            >
              <h2 className="text-base font-semibold text-slate-900">
                Assign Complaint
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Route this issue to a municipal department and optional staff
                assignee.
              </p>

              <form onSubmit={handleAssignSubmit} className="mt-4 space-y-4">
                <ErrorMessage title="Assignment failed" message={assignError} />
                {assignSuccess && (
                  <p
                    role="status"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
                  >
                    {assignSuccess}
                  </p>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="assign-department"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Department
                  </label>
                  <select
                    id="assign-department"
                    value={selectedDepartmentId}
                    onChange={(e) => handleDepartmentChange(e.target.value)}
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  >
                    <option value="">Select department...</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name} ({dept.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="assign-staff"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Staff Member (Optional)
                  </label>
                  <select
                    id="assign-staff"
                    value={selectedAssigneeId}
                    disabled={!selectedDepartmentId || isLoadingStaff}
                    onChange={(e) => setSelectedAssigneeId(e.target.value)}
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  >
                    <option value="">
                      {isLoadingStaff
                        ? 'Loading staff...'
                        : 'Unassigned (Department queue)'}
                    </option>
                    {staffList.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name}
                      </option>
                    ))}
                  </select>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  isLoading={isAssigning}
                >
                  Save Assignment
                </Button>
              </form>
            </section>

            {/* Status Management Card */}
            <section
              aria-label="Status controls"
              className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
            >
              <h2 className="text-base font-semibold text-slate-900">
                Update Status
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Current status:{' '}
                <span className="font-semibold text-slate-800">
                  {issue.status}
                </span>
              </p>

              <form onSubmit={handleStatusSubmit} className="mt-4 space-y-4">
                <ErrorMessage title="Status update failed" message={statusError} />
                {statusSuccess && (
                  <p
                    role="status"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
                  >
                    {statusSuccess}
                  </p>
                )}

                {allowedNextStatuses.length === 0 ? (
                  <p className="rounded-lg bg-slate-100 px-3 py-2.5 text-xs text-slate-600">
                    Closed issues cannot transition to another status.
                  </p>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="update-status"
                        className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
                      >
                        Next Status
                      </label>
                      <select
                        id="update-status"
                        value={selectedStatus}
                        onChange={(e) =>
                          setSelectedStatus(e.target.value as IssueStatus)
                        }
                        className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
                      >
                        {ISSUE_STATUS_OPTIONS.filter((opt) =>
                          allowedNextStatuses.includes(opt.value),
                        ).map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <Button
                      type="submit"
                      variant="secondary"
                      className="w-full"
                      isLoading={isUpdatingStatus}
                    >
                      Update Status
                    </Button>
                  </>
                )}
              </form>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
