import { Link } from 'react-router-dom';
import type { IssueItem } from '../types/issues';
import { formatCategoryLabel, formatShortDate } from '../utils/formatters';
import { PriorityBadge, StatusBadge } from './StatusBadge';

export function IssueCard({ issue }: { issue: IssueItem }) {
  const displayLocation =
    issue.location.address ||
    issue.location.approximateLocation ||
    issue.location.ward ||
    'Location available';

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={issue.status} />
            <PriorityBadge priority={issue.priority} />
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
              {formatCategoryLabel(issue.category)}
            </span>
          </div>
          <h3 className="pt-1 text-base font-semibold text-slate-900">
            <Link
              to={`/issues/${issue.id}`}
              className="hover:text-sky-700 hover:underline"
            >
              {issue.title}
            </Link>
          </h3>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
          <span aria-hidden="true">▲</span>
          <span>{issue.voteCount}</span>
          <span className="sr-only">votes</span>
        </div>
      </div>

      <p className="mt-2 line-clamp-2 text-sm text-slate-600">
        {issue.description}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>{displayLocation}</span>
        <div className="flex items-center gap-3">
          {issue.creator?.name && <span>By {issue.creator.name}</span>}
          <span>{formatShortDate(issue.createdAt)}</span>
        </div>
      </div>
    </article>
  );
}
