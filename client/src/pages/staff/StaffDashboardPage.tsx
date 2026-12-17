import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingIndicator } from '../../components/LoadingIndicator';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import {
  ApiError,
  fetchDepartmentIssueStatsRequest,
  fetchDepartmentIssuesRequest,
} from '../../services/api';
import type { IssueItem, StaffDepartmentStats } from '../../types/issues';
import { formatCategoryLabel, formatShortDate } from '../../utils/formatters';

function calculatePercent(count: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((count / total) * 100);
}

export function StaffDashboardPage() {
  const { user } = useAuth();
  const [issues, setIssues] = useState<IssueItem[]>([]);
  const [stats, setStats] = useState<StaffDepartmentStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (mode: 'initial' | 'refresh') => {
    if (mode === 'initial') {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setError(null);

    try {
      const [issuesRes, statsRes] = await Promise.all([
        fetchDepartmentIssuesRequest({ page: 1, limit: 10 }),
        fetchDepartmentIssueStatsRequest(),
      ]);
      setIssues(issuesRes.issues);
      setStats(statsRes);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load department dashboard.',
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard('initial');
  }, [loadDashboard]);

  const departmentInfo = useMemo(() => {
    const matched = issues.find(
      (issue) =>
        issue.department &&
        (!user?.departmentId || issue.department.id === user.departmentId),
    );
    return matched?.department ?? issues.find((i) => i.department)?.department ?? null;
  }, [issues, user?.departmentId]);

  const totalCount = stats?.totalIssues ?? 0;
  const openCount = stats?.issuesByStatus.open ?? 0;
  const inProgressCount = stats?.issuesByStatus.in_progress ?? 0;
  const resolvedCount = stats?.issuesByStatus.resolved ?? 0;
  const closedCount = stats?.issuesByStatus.closed ?? 0;
  const assignedToMeCount = stats?.assignedToMeCount ?? 0;

  const assignedToMeIssues = useMemo(
    () =>
      issues.filter((issue) =>
        Boolean(user?.id && issue.assignee?.id === user.id),
      ),
    [issues, user?.id],
  );

  const recentDepartmentIssues = issues.slice(0, 5);
  const recentAssignedIssues = assignedToMeIssues.slice(0, 5);

  const statCards = [
    {
      label: 'Total Department Issues',
      value: totalCount,
      description: 'Complaints routed to your queue',
      accent: 'bg-blue-50 text-blue-700',
    },
    {
      label: 'Open Issues',
      value: openCount,
      description: 'Awaiting staff action',
      accent: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'In Progress',
      value: inProgressCount,
      description: 'Currently being resolved',
      accent: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Resolved',
      value: resolvedCount,
      description: 'Completed by department staff',
      accent: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Assigned to Me',
      value: assignedToMeCount,
      description: 'Issues directly assigned to you',
      accent: 'bg-sky-50 text-sky-700',
    },
  ];

  const statusRows = [
    {
      label: 'Open',
      count: openCount,
      barClass: 'bg-blue-600',
      dotClass: 'bg-blue-600',
    },
    {
      label: 'In Progress',
      count: inProgressCount,
      barClass: 'bg-amber-500',
      dotClass: 'bg-amber-500',
    },
    {
      label: 'Resolved',
      count: resolvedCount,
      barClass: 'bg-emerald-600',
      dotClass: 'bg-emerald-600',
    },
    {
      label: 'Closed',
      count: closedCount,
      barClass: 'bg-slate-400',
      dotClass: 'bg-slate-400',
    },
  ];

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-blue-50/40 via-white to-slate-50/60 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col justify-between gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-white via-white to-blue-50/70 p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-800">
                Department Staff Workspace
              </span>
              {departmentInfo && (
                <span className="inline-flex items-center rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-blue-800">
                  {departmentInfo.name} ({departmentInfo.code})
                </span>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              Welcome back, {user?.name ?? 'Staff Member'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Review incoming civic complaints in your department queue and
              track your assigned resolutions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              isLoading={isRefreshing}
              onClick={() => void loadDashboard('refresh')}
            >
              Refresh
            </Button>
            <Link
              to="/staff/issues"
              className="inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              Open Department Queue
            </Link>
          </div>
        </header>

        {isLoading ? (
          <LoadingIndicator label="Loading department dashboard..." />
        ) : error ? (
          <div className="space-y-4 rounded-2xl border border-rose-200 bg-white p-6 shadow-xs">
            <ErrorMessage title="Unable to load dashboard" message={error} />
            <Button type="button" onClick={() => void loadDashboard('initial')}>
              Retry
            </Button>
          </div>
        ) : issues.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              No complaints in your department queue yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Issues routed to your department or assigned to you will appear
              here.
            </p>
            <Link
              to="/staff/issues"
              className="mt-4 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              View Department Queue
            </Link>
          </div>
        ) : (
          <>
            <section
              aria-label="Department statistics"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
            >
              {statCards.map((card) => (
                <div
                  key={card.label}
                  className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
                >
                  <span
                    className={`inline-flex rounded-lg px-2.5 py-1 text-xs font-semibold ${card.accent}`}
                  >
                    {card.label}
                  </span>
                  <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {card.description}
                  </p>
                </div>
              ))}
            </section>

            <section
              aria-label="Status distribution"
              className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Department Status Distribution
                  </h2>
                  <p className="text-xs text-slate-500">
                    Breakdown across {totalCount} department issues
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-3">
                {statusRows.map((row) => {
                  const percent = calculatePercent(row.count, totalCount);
                  return (
                    <div key={row.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${row.dotClass}`}
                          />
                          {row.label}
                        </span>
                        <span>
                          {row.count} ({percent}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${row.barClass}`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <section
                aria-label="Recent department issues"
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Recent Department Issues
                    </h2>
                    <p className="text-xs text-slate-500">
                      Latest complaints routed to your department
                    </p>
                  </div>
                  <Link
                    to="/staff/issues"
                    className="text-xs font-semibold text-blue-700 hover:text-blue-800"
                  >
                    View All
                  </Link>
                </div>

                <ul className="mt-4 divide-y divide-slate-100">
                  {recentDepartmentIssues.map((issue) => (
                    <li key={issue.id} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/staff/issues/${issue.id}`}
                            className="block truncate text-sm font-semibold text-slate-900 hover:text-blue-700"
                          >
                            {issue.title}
                          </Link>
                          <p className="mt-1 text-xs text-slate-500">
                            {formatCategoryLabel(issue.category)} ·{' '}
                            {formatShortDate(issue.createdAt)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <PriorityBadge priority={issue.priority} />
                          <StatusBadge status={issue.status} />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section
                aria-label="Recent issues assigned to me"
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Assigned to Me
                    </h2>
                    <p className="text-xs text-slate-500">
                      Issues directly assigned to your account
                    </p>
                  </div>
                  <Link
                    to="/staff/issues"
                    className="text-xs font-semibold text-blue-700 hover:text-blue-800"
                  >
                    Manage Queue
                  </Link>
                </div>

                {recentAssignedIssues.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    No issues are directly assigned to you right now.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-100">
                    {recentAssignedIssues.map((issue) => (
                      <li
                        key={issue.id}
                        className="py-3.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <Link
                              to={`/staff/issues/${issue.id}`}
                              className="block truncate text-sm font-semibold text-slate-900 hover:text-blue-700"
                            >
                              {issue.title}
                            </Link>
                            <p className="mt-1 text-xs text-slate-500">
                              {formatCategoryLabel(issue.category)} ·{' '}
                              {formatShortDate(issue.createdAt)}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <PriorityBadge priority={issue.priority} />
                            <StatusBadge status={issue.status} />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
