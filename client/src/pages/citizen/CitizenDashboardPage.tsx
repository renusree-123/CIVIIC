import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorMessage } from '../../components/ErrorMessage';
import { IssueCard } from '../../components/IssueCard';
import { LoadingIndicator } from '../../components/LoadingIndicator';
import { useAuth } from '../../hooks/useAuth';
import {
  ApiError,
  fetchMyIssueStatsRequest,
  fetchMyIssuesRequest,
} from '../../services/api';
import type { CitizenIssueStats, IssueItem } from '../../types/issues';

export function CitizenDashboardPage() {
  const { user } = useAuth();
  const [issues, setIssues] = useState<IssueItem[]>([]);
  const [stats, setStats] = useState<CitizenIssueStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      setIsLoading(true);
      setError(null);
      try {
        const [issuesRes, statsRes] = await Promise.all([
          fetchMyIssuesRequest({ page: 1, limit: 5 }),
          fetchMyIssueStatsRequest(),
        ]);
        if (isMounted) {
          setIssues(issuesRes.issues);
          setStats(statsRes);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load your dashboard summary.',
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      isMounted = false;
    };
  }, []);

  const totalReported = stats?.totalIssues ?? 0;
  const openCount = stats?.issuesByStatus.open ?? 0;
  const inProgressCount = stats?.issuesByStatus.in_progress ?? 0;
  const resolvedCount = stats?.issuesByStatus.resolved ?? 0;
  const closedCount = stats?.issuesByStatus.closed ?? 0;

  const recentIssues = issues.slice(0, 5);
  const statusBaseTotal = totalReported;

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

  const statCards = [
    {
      label: 'Total Reported',
      value: totalReported,
      description: 'All civic complaints submitted',
      iconBg: 'bg-blue-50 text-blue-700',
      icon: (
        <svg
          aria-hidden="true"
          className="h-5 w-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
      ),
    },
    {
      label: 'Open',
      value: openCount,
      description: 'Awaiting department review',
      iconBg: 'bg-indigo-50 text-indigo-700',
      icon: (
        <svg
          aria-hidden="true"
          className="h-5 w-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      ),
    },
    {
      label: 'In Progress',
      value: inProgressCount,
      description: 'Actively being addressed',
      iconBg: 'bg-amber-50 text-amber-700',
      icon: (
        <svg
          aria-hidden="true"
          className="h-5 w-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M13 10V3L4 14h7v7l9-11h-7z"
          />
        </svg>
      ),
    },
    {
      label: 'Resolved',
      value: resolvedCount,
      description: 'Completed by departments',
      iconBg: 'bg-emerald-50 text-emerald-700',
      icon: (
        <svg
          aria-hidden="true"
          className="h-5 w-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      ),
    },
  ];

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-blue-50/40 via-white to-slate-50/60 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Welcome Header */}
        <header className="flex flex-col justify-between gap-5 rounded-2xl border border-blue-100 bg-gradient-to-r from-white via-white to-blue-50/70 p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-800">
              Citizen Workspace
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Welcome back, {user?.name ?? 'Citizen'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Here&apos;s an overview of your civic reports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/issues"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-blue-300 hover:bg-blue-50/40"
            >
              Explore Public Issues
            </Link>
            <Link
              to="/issues/report"
              className="rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:from-blue-800 hover:to-indigo-700"
            >
              Report New Issue
            </Link>
          </div>
        </header>

        <ErrorMessage title="Dashboard error" message={error} />

        {isLoading ? (
          <LoadingIndicator label="Loading your civic activity..." />
        ) : (
          <>
            {/* Statistics Cards */}
            <section
              aria-label="Issue summary statistics"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              {statCards.map((card) => (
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
                  <div
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.iconBg}`}
                  >
                    {card.icon}
                  </div>
                </div>
              ))}
            </section>

            {/* Status Overview & Quick Actions */}
            <div className="grid gap-6 lg:grid-cols-3">
              <section
                aria-label="Issue status overview"
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-2"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Issue Status Overview
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Distribution across your {statusBaseTotal} loaded report
                      {statusBaseTotal === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-4">
                  {statusRows.map((row) => {
                    const percentage =
                      statusBaseTotal > 0
                        ? Math.round((row.count / statusBaseTotal) * 100)
                        : 0;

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
                            {row.count} ({percentage}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all ${row.barClass}`}
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section
                aria-label="Quick actions"
                className="flex flex-col justify-between rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50/50 p-6 shadow-xs"
              >
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Quick Actions
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Jump directly to key citizen workflows.
                  </p>

                  <div className="mt-4 space-y-2.5">
                    <Link
                      to="/issues/report"
                      className="flex items-center justify-between rounded-xl border border-blue-200 bg-white px-4 py-3 text-sm font-semibold text-blue-800 transition hover:bg-blue-50"
                    >
                      <span>Report a New Issue</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                    <Link
                      to="/issues"
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-blue-200 hover:text-blue-800"
                    >
                      <span>Browse Public Issues</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                    <Link
                      to="/issues/my"
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-blue-200 hover:text-blue-800"
                    >
                      <span>View My Complaints</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </div>
              </section>
            </div>

            {/* Recently Reported Issues */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Recently Reported Issues
                  </h2>
                  <p className="text-xs text-slate-500">
                    Your 5 most recent civic submissions
                  </p>
                </div>
                <Link
                  to="/issues/my"
                  className="text-sm font-semibold text-blue-700 hover:text-blue-800"
                >
                  View All Issues →
                </Link>
              </div>

              {recentIssues.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    You have not reported any civic issues yet.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Submit a report to help municipal teams address issues in
                    your neighborhood.
                  </p>
                  <Link
                    to="/issues/report"
                    className="mt-4 inline-block rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    Report an Issue
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentIssues.map((issue) => (
                    <IssueCard key={issue.id} issue={issue} />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
