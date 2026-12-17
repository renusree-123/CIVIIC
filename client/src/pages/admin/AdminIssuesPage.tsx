import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { IssuesMapView } from '../../components/IssuesMapView';
import { LoadingIndicator } from '../../components/LoadingIndicator';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import {
  ApiError,
  fetchAdminDepartmentsRequest,
  fetchPublicIssuesRequest,
} from '../../services/api';
import type { AdminDepartment } from '../../types/admin';
import {
  ISSUE_CATEGORY_OPTIONS,
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
  type IssueItem,
  type PaginationMeta,
} from '../../types/issues';
import { formatCategoryLabel, formatShortDate } from '../../utils/formatters';

export function AdminIssuesPage() {
  const [issues, setIssues] = useState<IssueItem[]>([]);
  const [departments, setDepartments] = useState<AdminDepartment[]>([]);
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
  const [departmentFilter, setDepartmentFilter] = useState('');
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

  useEffect(() => {
    let isMounted = true;
    fetchAdminDepartmentsRequest(false)
      .then((res) => {
        if (isMounted) {
          setDepartments(res.departments);
        }
      })
      .catch(() => {
        // Non-blocking: filters remain usable even if department lookup fails
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const loadIssues = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const isUnassignedFilter = departmentFilter === 'unassigned';
      const data = await fetchPublicIssuesRequest({
        page,
        limit: 10,
        ...(status ? { status } : {}),
        ...(category ? { category } : {}),
        ...(priority ? { priority } : {}),
        ...(departmentFilter && !isUnassignedFilter
          ? { departmentId: departmentFilter }
          : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
      });

      const filteredIssues = isUnassignedFilter
        ? data.issues.filter((issue) => issue.department === null)
        : data.issues;

      setIssues(filteredIssues);
      setPagination(data.pagination);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load platform issues.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [page, status, category, priority, departmentFilter, debouncedSearch]);

  useEffect(() => {
    void loadIssues();
  }, [loadIssues]);

  const hasActiveFilters =
    Boolean(searchInput) ||
    Boolean(status) ||
    Boolean(category) ||
    Boolean(priority) ||
    Boolean(departmentFilter);

  function handleResetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setStatus('');
    setCategory('');
    setPriority('');
    setDepartmentFilter('');
    setPage(1);
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-blue-50/40 via-white to-slate-50/60 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Page Header */}
        <header className="flex flex-col justify-between gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-white via-white to-blue-50/70 p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-800">
              Admin Workspace
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              Issue Management
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Review and manage civic complaints across the platform.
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
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm shadow-xs">
              <span className="text-slate-500">Total Results: </span>
              <span className="font-bold text-slate-900">{pagination.total}</span>
            </div>
          </div>
        </header>

        {/* Search & Filters */}
        <section
          aria-label="Search and filter issues"
          className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
        >
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1 lg:col-span-1">
              <label
                htmlFor="admin-issue-search"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Search
              </label>
              <input
                id="admin-issue-search"
                type="search"
                placeholder="Title, description, address..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="admin-filter-status"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Status
              </label>
              <select
                id="admin-filter-status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="">All Statuses</option>
                {ISSUE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="admin-filter-category"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Category
              </label>
              <select
                id="admin-filter-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="">All Categories</option>
                {ISSUE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="admin-filter-priority"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Priority
              </label>
              <select
                id="admin-filter-priority"
                value={priority}
                onChange={(e) => {
                  setPriority(e.target.value);
                  setPage(1);
                }}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="">All Priorities</option>
                {ISSUE_PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="admin-filter-department"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Department
              </label>
              <select
                id="admin-filter-department"
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value);
                  setPage(1);
                }}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="">All Departments</option>
                <option value="unassigned">Unassigned</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex justify-end border-t border-slate-100 pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleResetFilters}
              >
                Reset Filters
              </Button>
            </div>
          )}
        </section>

        {/* Table / States */}
        {isLoading ? (
          <LoadingIndicator label="Loading civic complaints..." />
        ) : error ? (
          <div className="space-y-4 rounded-2xl border border-rose-200 bg-white p-6 shadow-xs">
            <ErrorMessage title="Unable to load issues" message={error} />
            <Button type="button" onClick={() => void loadIssues()}>
              Retry
            </Button>
          </div>
        ) : issues.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              No matching complaints found.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {hasActiveFilters
                ? 'Try clearing or adjusting your search and filter criteria.'
                : 'Complaints submitted by citizens will appear here.'}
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
          <>
            {viewMode === 'map' ? (
              <IssuesMapView issues={issues} detailBasePath="/admin/issues" />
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
                    <th className="px-5 py-3.5 text-right">Votes</th>
                    <th className="px-5 py-3.5">Created</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {issues.map((issue) => (
                    <tr key={issue.id} className="hover:bg-blue-50/30">
                      <td className="px-5 py-4 font-medium text-slate-900">
                        <div className="max-w-xs truncate">{issue.title}</div>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {formatCategoryLabel(issue.category)}
                      </td>
                      <td className="px-5 py-4">
                        <PriorityBadge priority={issue.priority} />
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={issue.status} />
                      </td>
                      <td className="px-5 py-4 text-slate-700">
                        {issue.department ? (
                          issue.department.name
                        ) : (
                          <span className="rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right font-semibold text-slate-700">
                        {issue.voteCount}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-slate-500">
                        {formatShortDate(issue.createdAt)}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <Link
                          to={`/admin/issues/${issue.id}`}
                          className="font-semibold text-blue-700 hover:text-blue-800 hover:underline"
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
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500">
                  Page {pagination.page} of {pagination.totalPages} (
                  {pagination.total} total)
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
