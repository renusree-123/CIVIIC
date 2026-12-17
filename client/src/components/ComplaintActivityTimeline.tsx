import type { ReactNode } from 'react';
import type {
  ComplaintActivityItem,
  ComplaintActivityType,
} from '../types/issues';
import { formatDateTime } from '../utils/formatters';
import { Button } from './Button';
import { ErrorMessage } from './ErrorMessage';
import { LoadingIndicator } from './LoadingIndicator';

interface ComplaintActivityTimelineProps {
  activities: ComplaintActivityItem[];
  isLoading: boolean;
  error: string | null;
  onRetry?: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  citizen: 'Citizen',
  department_staff: 'Department Staff',
  admin: 'Admin',
};

function getActivityVisual(actionType: ComplaintActivityType): {
  circleClass: string;
  label: string;
  icon: ReactNode;
} {
  switch (actionType) {
    case 'complaint_created':
      return {
        circleClass: 'bg-blue-100 text-blue-700 border-blue-200',
        label: 'Created',
        icon: (
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" />
          </svg>
        ),
      };
    case 'department_assigned':
      return {
        circleClass: 'bg-indigo-100 text-indigo-700 border-indigo-200',
        label: 'Department',
        icon: (
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a1 1 0 110 2H4a1 1 0 110-2V4zm3 2a1 1 0 000 2h2a1 1 0 100-2H7zm0 4a1 1 0 000 2h2a1 1 0 100-2H7zm4-4a1 1 0 100 2h2a1 1 0 100-2h-2zm0 4a1 1 0 100 2h2a1 1 0 100-2h-2z"
              clipRule="evenodd"
            />
          </svg>
        ),
      };
    case 'staff_assigned':
      return {
        circleClass: 'bg-sky-100 text-sky-700 border-sky-200',
        label: 'Assigned',
        icon: (
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 8a7 7 0 1114 0H3z" />
          </svg>
        ),
      };
    case 'staff_progress_update':
      return {
        circleClass: 'bg-violet-100 text-violet-700 border-violet-200',
        label: 'Update',
        icon: (
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7z"
              clipRule="evenodd"
            />
          </svg>
        ),
      };
    case 'complaint_resolved':
      return {
        circleClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
        label: 'Resolved',
        icon: (
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
              clipRule="evenodd"
            />
          </svg>
        ),
      };
    case 'complaint_reopened':
      return {
        circleClass: 'bg-orange-100 text-orange-700 border-orange-200',
        label: 'Reopened',
        icon: (
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z"
              clipRule="evenodd"
            />
          </svg>
        ),
      };
    case 'status_changed':
    default:
      return {
        circleClass: 'bg-amber-100 text-amber-700 border-amber-200',
        label: 'Status',
        icon: (
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
              clipRule="evenodd"
            />
          </svg>
        ),
      };
  }
}

export function ComplaintActivityTimeline({
  activities,
  isLoading,
  error,
  onRetry,
}: ComplaintActivityTimelineProps) {
  return (
    <section
      aria-label="Complaint activity timeline"
      className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Activity Timeline
          </h2>
          <p className="text-xs text-slate-500">
            Chronological history of updates on this complaint
          </p>
        </div>
        {!isLoading && !error && (
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
            {activities.length} {activities.length === 1 ? 'event' : 'events'}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="py-4">
          <LoadingIndicator label="Loading activity timeline..." />
        </div>
      ) : error ? (
        <div className="mt-4 space-y-3">
          <ErrorMessage title="Unable to load activity" message={error} />
          {onRetry && (
            <Button type="button" variant="outline" onClick={onRetry}>
              Retry
            </Button>
          )}
        </div>
      ) : activities.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">
          No activity recorded for this complaint yet.
        </p>
      ) : (
        <ol className="relative mt-5 space-y-6 before:absolute before:top-2 before:bottom-2 before:left-4 before:w-0.5 before:bg-slate-200">
          {activities.map((item) => {
            const visual = getActivityVisual(item.actionType);
            const roleLabel = item.performedBy?.role
              ? (ROLE_LABELS[item.performedBy.role] ?? item.performedBy.role)
              : null;

            return (
              <li key={item.id} className="relative flex gap-4 pl-1">
                <span
                  aria-label={visual.label}
                  className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${visual.circleClass}`}
                >
                  {visual.icon}
                </span>

                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {item.description}
                    </p>
                    <time
                      dateTime={item.timestamp}
                      className="text-xs text-slate-500"
                    >
                      {formatDateTime(item.timestamp)}
                    </time>
                  </div>

                  {item.performedBy && (
                    <p className="mt-1 text-xs text-slate-600">
                      By{' '}
                      <span className="font-medium text-slate-800">
                        {item.performedBy.name}
                      </span>
                      {roleLabel ? ` · ${roleLabel}` : ''}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
