import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingIndicator } from '../../components/LoadingIndicator';
import { StatusBadge } from '../../components/StatusBadge';
import { ApiError, fetchMyIssuesRequest } from '../../services/api';
import type { IssueItem, PaginationMeta } from '../../types/issues';
import { formatCategoryLabel, formatShortDate } from '../../utils/formatters';

export function MyIssuesPage() {
  const [issues, setIssues] = useState<IssueItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadMyIssues() {
      setIsLoading(true);
      setError(null);
      try {
        const data = await fetchMyIssuesRequest({ page, limit: 10 });
        if (isMounted) {
          setIssues(data.issues);
          setPagination(data.pagination);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load your reported issues.',
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadMyIssues();

    return () => {
      isMounted = false;
    };
  }, [page]);

  return (
    <main className="p-6 sm:p-8">
      <div className="max-w-5xl space-y-6">
        <header className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">My Issues</h1>
            <p className="mt-1 text-sm text-slate-600">
              All civic issues and grievances you have reported.
            </p>
          </div>
          <Link
            to="/issues/report"
            className="inline-block rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
          >
            Report New Issue
          </Link>
        </header>

        <ErrorMessage title="Unable to load issues" message={error} />

        {isLoading ? (
          <LoadingIndicator label="Loading your issues..." />
        ) : issues.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              No reported issues found.
            </p>
            <Link
              to="/issues/report"
              className="mt-4 inline-block rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800"
            >
              Report your first issue
            </Link>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Title</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Date</th>
                    <th className="px-5 py-3.5 text-right">Votes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {issues.map((issue) => (
                    <tr key={issue.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4 font-medium text-slate-900">
                        <Link
                          to={`/issues/${issue.id}`}
                          className="hover:text-sky-700 hover:underline"
                        >
                          {issue.title}
                        </Link>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {formatCategoryLabel(issue.category)}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={issue.status} />
                      </td>
                      <td className="px-5 py-4 text-slate-500">
                        {formatShortDate(issue.createdAt)}
                      </td>
                      <td className="px-5 py-4 text-right font-semibold text-slate-700">
                        {issue.voteCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500">
                  Page {pagination.page} of {pagination.totalPages} (
                  {pagination.total} total)
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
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
