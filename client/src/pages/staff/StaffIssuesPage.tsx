import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { IssuesMapView } from '../../components/IssuesMapView';
import { LoadingIndicator } from '../../components/LoadingIndicator';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import { ApiError, fetchDepartmentIssuesRequest } from '../../services/api';
import {
  ISSUE_CATEGORY_OPTIONS,
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
  type IssueItem,
  type PaginationMeta,
} from '../../types/issues';
import { formatCategoryLabel, formatShortDate } from '../../utils/formatters';

export function StaffIssuesPage() {
  const [issues, setIssues] = useState<IssueItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [assignedToMe, setAssignedToMe] = useState(false);
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'table' | 'map'>('table');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadIssues = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchDepartmentIssuesRequest({
        page,
        limit: 10,
        ...(status ? { status } : {}),
        ...(category ? { category } : {}),
        ...(priority ? { priority } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(assignedToMe ? { assignedToMe: true } : {}),
      });
      setIssues(data.issues);
      setPagination(data.pagination);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load department queue.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [page, status, category, priority, debouncedSearch, assignedToMe]);

  useEffect(() => {
    void loadIssues();
  }, [loadIssues]);

  const hasActiveFilters =
    Boolean(searchInput) ||
    Boolean(status) ||
    Boolean(category) ||
    Boolean(priority) ||
    assignedToMe;

  function handleResetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setStatus('');
    setCategory('');
    setPriority('');
    setAssignedToMe(false);
    setPage(1);
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-blue-50/40 via-white to-slate-50/60 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col justify-between gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-white via-white to-blue-50/70 p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-800">
              Department Staff Workspace
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              Department Queue
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Review and filter civic complaints assigned to your department or
              directly to you.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="View mode"
              className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
            >
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-pressed={viewMode === 'table'}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'table'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Table View
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                aria-pressed={viewMode === 'map'}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'map'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Map View
              </button>
            </div>
            <div className="rounded-xl border border-blue-100 bg-white px-4 py-2.5 text-right shadow-2xs">
              <p className="text-xs font-medium text-slate-500">Total Issues</p>
              <p className="text-xl font-bold text-slate-900">
                {pagination.total}
              </p>
            </div>
          </div>
        </header>

        <section
          aria-label="Queue filters"
          className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <label
                htmlFor="staff-queue-search"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Search
              </label>
              <input
                id="staff-queue-search"
                type="search"
                placeholder="Search title or description..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="staff-queue-status"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Status
              </label>
              <select
                id="staff-queue-status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="">All Statuses</option>
                {ISSUE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="staff-queue-category"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Category
              </label>
              <select
                id="staff-queue-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="">All Categories</option>
                {ISSUE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="staff-queue-priority"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Priority
              </label>
              <select
                id="staff-queue-priority"
                value={priority}
                onChange={(e) => {
                  setPriority(e.target.value);
                  setPage(1);
                }}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="">All Priorities</option>
                {ISSUE_PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <label
              htmlFor="staff-assigned-to-me"
              className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700"
            >
              <input
                id="staff-assigned-to-me"
                type="checkbox"
                checked={assignedToMe}
                onChange={(e) => {
                  setAssignedToMe(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Assigned to Me
            </label>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                onClick={handleResetFilters}
              >
                Reset Filters
              </Button>
            )}
          </div>
        </section>

        {isLoading ? (
          <LoadingIndicator label="Loading department queue..." />
        ) : error ? (
          <div className="space-y-4 rounded-2xl border border-rose-200 bg-white p-6 shadow-xs">
            <ErrorMessage title="Unable to load queue" message={error} />
            <Button type="button" onClick={() => void loadIssues()}>
              Retry
            </Button>
          </div>
        ) : issues.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              {hasActiveFilters
                ? 'No issues match your current filters.'
                : 'No issues in your department queue.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {hasActiveFilters
                ? 'Adjust or reset your filters to view more complaints.'
                : 'New complaints assigned to your department will appear here.'}
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                onClick={handleResetFilters}
              >
                Reset Filters
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {viewMode === 'map' ? (
              <IssuesMapView issues={issues} detailBasePath="/staff/issues" />
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Issue</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Priority</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Department</th>
                    <th className="px-5 py-3.5">Assignee</th>
                    <th className="px-5 py-3.5">Votes</th>
                    <th className="px-5 py-3.5">Created</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {issues.map((issue) => (
                    <tr key={issue.id} className="hover:bg-blue-50/30">
                      <td className="max-w-xs px-5 py-4 font-semibold text-slate-900">
                        <p className="line-clamp-2">{issue.title}</p>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-slate-600">
                        {formatCategoryLabel(issue.category)}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <PriorityBadge priority={issue.priority} />
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <StatusBadge status={issue.status} />
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-slate-700">
                        {issue.department ? issue.department.name : 'Unassigned'}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-slate-700">
                        {issue.assignee ? issue.assignee.name : 'Unassigned'}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-slate-700">
                        {issue.voteCount}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-slate-500">
                        {formatShortDate(issue.createdAt)}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <Link
                          to={`/staff/issues/${issue.id}`}
                          className="inline-flex items-center rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                        >
                          View Details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}

            {pagination.totalPages > 1 && (
              <nav
                aria-label="Queue pagination"
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-5 py-3.5 shadow-xs"
              >
                <p className="text-xs font-medium text-slate-600">
                  Page {pagination.page} of {pagination.totalPages} (
                  {pagination.total} total)
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((prev) => prev + 1)}
                  >
                    Next
                  </Button>
                </div>
              </nav>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
