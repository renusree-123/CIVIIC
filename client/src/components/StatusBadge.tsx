import type { IssuePriority, IssueStatus } from '../types/issues';

const STATUS_STYLES: Record<IssueStatus, { label: string; className: string }> =
  {
    open: {
      label: 'Open',
      className: 'bg-sky-100 text-sky-800',
    },
    in_progress: {
      label: 'In Progress',
      className: 'bg-amber-100 text-amber-800',
    },
    resolved: {
      label: 'Resolved',
      className: 'bg-emerald-100 text-emerald-800',
    },
    closed: {
      label: 'Closed',
      className: 'bg-slate-200 text-slate-700',
    },
  };

const PRIORITY_STYLES: Record<
  IssuePriority,
  { label: string; className: string }
> = {
  low: {
    label: 'Low',
    className: 'bg-slate-100 text-slate-700',
  },
  medium: {
    label: 'Medium',
    className: 'bg-blue-50 text-blue-700',
  },
  high: {
    label: 'High',
    className: 'bg-orange-100 text-orange-800',
  },
  critical: {
    label: 'Critical',
    className: 'bg-rose-100 text-rose-800',
  },
};

export function StatusBadge({ status }: { status: IssueStatus }) {
  const style = STATUS_STYLES[status] ?? {
    label: status,
    className: 'bg-slate-100 text-slate-700',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.className}`}
    >
      {style.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: IssuePriority }) {
  const style = PRIORITY_STYLES[priority] ?? {
    label: priority,
    className: 'bg-slate-100 text-slate-700',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${style.className}`}
    >
      {style.label}
    </span>
  );
}
