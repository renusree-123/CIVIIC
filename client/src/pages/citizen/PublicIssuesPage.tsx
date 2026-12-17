import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { IssueCard } from '../../components/IssueCard';
import { LoadingIndicator } from '../../components/LoadingIndicator';
import { ApiError, fetchPublicIssuesRequest } from '../../services/api';
import {
  ISSUE_CATEGORY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
  type IssueItem,
  type PaginationMeta,
} from '../../types/issues';

export function PublicIssuesPage() {
  const [issues, setIssues] = useState<IssueItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadPublicIssues() {
      setIsLoading(true);
      setError(null);
      try {
        const data = await fetchPublicIssuesRequest({
          page,
          limit: 10,
          ...(category ? { category } : {}),
          ...(status ? { status } : {}),
        });
        if (isMounted) {
          setIssues(data.issues);
          setPagination(data.pagination);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load public issues.',
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadPublicIssues();

    return () => {
      isMounted = false;
    };
  }, [page, category, status]);

  function handleCategoryChange(nextCategory: string) {
    setCategory(nextCategory);
    setPage(1);
  }

  function handleStatusChange(nextStatus: string) {
    setStatus(nextStatus);
    setPage(1);
  }

  return (
    <main className="p-6 sm:p-8">
      <div className="max-w-5xl space-y-6">
        <header className="border-b border-slate-200 pb-5">
          <h1 className="text-2xl font-bold text-slate-900">Public Issues</h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse community-reported issues, view progress, and upvote
            priorities.
          </p>
        </header>

        <section
          aria-label="Filter public issues"
          className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2"
        >
          <div className="space-y-1">
            <label
              htmlFor="filter-category"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Filter by Category
            </label>
            <select
              id="filter-category"
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-200"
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
              htmlFor="filter-status"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Filter by Status
            </label>
            <select
              id="filter-status"
              value={status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-200"
            >
              <option value="">All Statuses</option>
              {ISSUE_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        <ErrorMessage title="Unable to load public issues" message={error} />

        {isLoading ? (
          <LoadingIndicator label="Loading public issues..." />
        ) : issues.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              No issues match the selected filters.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {issues.map((issue) => (
                <IssueCard key={issue.id} issue={issue} />
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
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
