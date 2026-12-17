import { useCallback, useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingIndicator } from '../../components/LoadingIndicator';
import { useAuth } from '../../hooks/useAuth';
import { ApiError, fetchAdminStatsRequest } from '../../services/api';
import type { AdminStats } from '../../types/admin';
import { ISSUE_CATEGORY_OPTIONS } from '../../types/issues';
import { formatCategoryLabel } from '../../utils/formatters';

function calculatePercent(count: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((count / total) * 100);
}

export function AdminDashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async (mode: 'initial' | 'refresh') => {
    if (mode === 'initial') {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setError(null);

    try {
      const data = await fetchAdminStatsRequest();
      setStats(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load platform statistics.',
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadStats('initial');
  }, [loadStats]);

  const statusRows = stats
    ? [
        {
          label: 'Open',
          count: stats.issuesByStatus.open,
          barClass: 'bg-blue-600',
          dotClass: 'bg-blue-600',
        },
        {
          label: 'In Progress',
          count: stats.issuesByStatus.in_progress,
          barClass: 'bg-amber-500',
          dotClass: 'bg-amber-500',
        },
        {
          label: 'Resolved',
          count: stats.issuesByStatus.resolved,
          barClass: 'bg-emerald-600',
          dotClass: 'bg-emerald-600',
        },
        {
          label: 'Closed',
          count: stats.issuesByStatus.closed,
          barClass: 'bg-slate-400',
          dotClass: 'bg-slate-400',
        },
      ]
    : [];

  const primaryStatCards = stats
    ? [
        {
          label: 'Total Issues',
          value: stats.totalIssues,
          description: 'All civic complaints logged',
          iconBg: 'bg-blue-50 text-blue-700',
        },
        {
          label: 'Open Issues',
          value: stats.issuesByStatus.open,
          description: 'Awaiting triage or assignment',
          iconBg: 'bg-indigo-50 text-indigo-700',
        },
        {
          label: 'In Progress',
          value: stats.issuesByStatus.in_progress,
          description: 'Currently being worked on',
          iconBg: 'bg-amber-50 text-amber-700',
        },
        {
          label: 'Resolved Issues',
          value: stats.issuesByStatus.resolved,
          description: 'Marked resolved by staff',
          iconBg: 'bg-emerald-50 text-emerald-700',
        },
      ]
    : [];

  const totalResolved =
    stats?.totalResolved ??
    (stats
      ? stats.issuesByStatus.resolved + stats.issuesByStatus.closed
      : 0);
  const resolutionRate =
    stats?.resolutionRate ??
    (stats && stats.totalIssues > 0
      ? Math.round((totalResolved / stats.totalIssues) * 1000) / 10
      : 0);
  const averageResolutionHours = stats?.averageResolutionHours ?? 0;
  const monthlyTrends = stats?.monthlyTrends ?? [];
  const maxMonthlyCount = Math.max(
    1,
    ...monthlyTrends.map((item) => item.count),
  );

  const platformMetricCards = stats
    ? [
        {
          label: 'Total Citizens',
          value: String(stats.totalCitizens),
          description: 'Registered citizen accounts',
        },
        {
          label: 'Department Staff',
          value: String(stats.totalDepartmentStaff),
          description: 'Municipal staff accounts',
        },
        {
          label: 'Active Departments',
          value: String(stats.totalActiveDepartments),
          description: 'Operational municipal units',
        },
        {
          label: 'Total Resolved',
          value: String(totalResolved),
          description: 'Resolved and closed complaints',
        },
        {
          label: 'Resolution Rate',
          value: `${resolutionRate}%`,
          description: 'Share of complaints resolved',
        },
        {
          label: 'Avg Resolution Time',
          value: `${averageResolutionHours}h`,
          description: 'Mean hours to resolve',
        },
      ]
    : [];

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-blue-50/40 via-white to-slate-50/60 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Welcome Header */}
        <header className="flex flex-col justify-between gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-white via-white to-blue-50/70 p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-800">
              Admin Workspace
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Welcome back, {user?.name ?? 'Admin'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Here&apos;s what&apos;s happening across CIVIIC.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            isLoading={isRefreshing}
            disabled={isLoading}
            onClick={() => void loadStats('refresh')}
          >
            {isRefreshing ? 'Refreshing...' : 'Refresh Stats'}
          </Button>
        </header>

        {isLoading ? (
          <LoadingIndicator label="Loading platform statistics..." fullPage />
        ) : error ? (
          <div className="space-y-4 rounded-2xl border border-rose-200 bg-white p-6 shadow-xs">
            <ErrorMessage title="Unable to load statistics" message={error} />
            <Button
              type="button"
              onClick={() => void loadStats('initial')}
            >
              Retry
            </Button>
          </div>
        ) : stats ? (
          <>
            {/* Issue Statistics Cards */}
            <section
              aria-label="Issue statistics"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              {primaryStatCards.map((card) => (
                <div
                  key={card.label}
                  className="flex items-start justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:border-blue-200 hover:shadow-sm"
                >
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {card.label}
                    </p>
                    <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                      {card.value}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {card.description}
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${card.iconBg}`}
                  >
                    #
                  </span>
                </div>
              ))}
            </section>

            {/* User, Department & Resolution Metrics */}
            <section
              aria-label="Platform capacity metrics"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {platformMetricCards.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50/40 p-5 shadow-xs"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-blue-800">
                    {metric.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-slate-900">
                    {metric.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {metric.description}
                  </p>
                </div>
              ))}
            </section>

            {stats.totalIssues === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
                <p className="text-sm font-semibold text-slate-800">
                  No civic issues have been reported yet.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Status, category, and department distributions will populate as
                  citizens submit reports.
                </p>
              </div>
            )}

            {/* Monthly Complaint Trends */}
            {monthlyTrends.length > 0 && (
              <section
                aria-label="Monthly complaint trends"
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Monthly Complaint Trends (Last 12 Months)
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Reported vs. resolved complaints per month from MongoDB
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" />
                      Reported
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                      Resolved
                    </span>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-6 gap-2 sm:grid-cols-12">
                  {monthlyTrends.map((item) => {
                    const totalHeightPct = Math.round(
                      (item.count / maxMonthlyCount) * 100,
                    );
                    const resolvedHeightPct = Math.round(
                      (item.resolvedCount / maxMonthlyCount) * 100,
                    );
                    return (
                      <div
                        key={item.month}
                        className="flex flex-col items-center gap-2"
                        title={`${item.label}: ${item.count} reported, ${item.resolvedCount} resolved`}
                      >
                        <div className="flex h-32 w-full items-end justify-center gap-1 rounded-lg bg-slate-50 px-1 pt-2">
                          <div
                            className="w-2.5 rounded-t bg-blue-600 transition-all"
                            style={{
                              height: `${item.count > 0 ? Math.max(8, totalHeightPct) : 0}%`,
                            }}
                          />
                          <div
                            className="w-2.5 rounded-t bg-emerald-500 transition-all"
                            style={{
                              height: `${item.resolvedCount > 0 ? Math.max(8, resolvedHeightPct) : 0}%`,
                            }}
                          />
                        </div>
                        <span className="text-[10px] font-medium text-slate-500">
                          {item.label.split(' ')[0]}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-700">
                          {item.count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Analytics Sections */}
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Issue Status Distribution */}
              <section
                aria-label="Issue status distribution"
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <h2 className="text-base font-semibold text-slate-900">
                  Issue Status Distribution
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Share of {stats.totalIssues} total issue
                  {stats.totalIssues === 1 ? '' : 's'} by workflow status
                </p>

                <div className="mt-5 space-y-4">
                  {statusRows.map((row) => {
                    const pct = calculatePercent(row.count, stats.totalIssues);
                    return (
                      <div key={row.label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                            <span
                              aria-hidden="true"
                              className={`h-2 w-2 rounded-full ${row.dotClass}`}
                            />
                            {row.label}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all ${row.barClass}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Issue Category Breakdown */}
              <section
                aria-label="Issue category breakdown"
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <h2 className="text-base font-semibold text-slate-900">
                  Issue Category Breakdown
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Reports grouped by civic infrastructure category
                </p>

                <div className="mt-5 space-y-3.5">
                  {ISSUE_CATEGORY_OPTIONS.map((cat) => {
                    const count = stats.issuesByCategory[cat.value] ?? 0;
                    const pct = calculatePercent(count, stats.totalIssues);
                    return (
                      <div key={cat.value} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700">
                            {formatCategoryLabel(cat.value)}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-indigo-600 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Department-Wise Issue Counts */}
            <section
              aria-label="Department-wise issue counts"
              className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Department-Wise Issue Counts
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Complaint volume per municipal department, including
                    unassigned reports
                  </p>
                </div>
              </div>

              {stats.issuesByDepartment.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  No department issue data available yet.
                </p>
              ) : (
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {stats.issuesByDepartment.map((dept) => {
                    const isUnassigned = dept.departmentId === null;
                    const pct = calculatePercent(dept.count, stats.totalIssues);
                    return (
                      <div
                        key={dept.departmentId ?? 'unassigned'}
                        className={`rounded-xl border p-4 ${
                          isUnassigned
                            ? 'border-amber-200 bg-amber-50/40'
                            : 'border-slate-200 bg-slate-50/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {dept.departmentName}
                            </span>
                            {dept.departmentCode && (
                              <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-800">
                                {dept.departmentCode}
                              </span>
                            )}
                            {isUnassigned && (
                              <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                                Needs Assignment
                              </span>
                            )}
                          </div>
                          <span className="text-sm font-bold text-slate-900">
                            {dept.count}
                          </span>
                        </div>
                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white">
                          <div
                            className={`h-full rounded-full ${
                              isUnassigned ? 'bg-amber-500' : 'bg-blue-600'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
