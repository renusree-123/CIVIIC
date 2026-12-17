import { getRoleLabel } from '../context/authContextValue';
import { useAuth } from '../hooks/useAuth';
import type { UserRole } from '../types/auth';

interface DashboardPlaceholderPageProps {
  role: UserRole;
}

const ROLE_COPY: Record<
  UserRole,
  { title: string; subtitle: string; nextSteps: string }
> = {
  citizen: {
    title: 'Citizen Dashboard',
    subtitle: 'Report civic issues, track your submissions, and upvote community reports.',
    nextSteps:
      'Issue reporting, interactive map selection, and personal grievance tracking will be added here.',
  },
  department_staff: {
    title: 'Department Staff Dashboard',
    subtitle: 'Manage grievances assigned to you and your municipal department.',
    nextSteps:
      'Department issue queue, status workflow controls, and field comment tools will be added here.',
  },
  admin: {
    title: 'Admin Dashboard',
    subtitle: 'Oversee municipal departments, issue assignments, and city-wide metrics.',
    nextSteps:
      'Department management, issue assignment controls, and moderation tools will be added here.',
  },
};

export function DashboardPlaceholderPage({
  role,
}: DashboardPlaceholderPageProps) {
  const { user } = useAuth();
  const copy = ROLE_COPY[role];

  return (
    <main className="p-6 sm:p-8">
      <div className="max-w-3xl space-y-6">
        <header className="border-b border-slate-200 pb-5">
          <span className="inline-block rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-sky-800">
            {getRoleLabel(role)} Workspace
          </span>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">
            {copy.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{copy.subtitle}</p>
        </header>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Signed-In Account
          </h2>
          {user && (
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-slate-500">Name</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{user.name}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {user.email}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Role</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {getRoleLabel(user.role)}
                </dd>
              </div>
            </dl>
          )}
        </section>

        <section className="rounded-xl border border-dashed border-slate-300 bg-slate-100/60 p-6">
          <h2 className="text-sm font-semibold text-slate-800">
            Dashboard Foundation Ready
          </h2>
          <p className="mt-1 text-sm text-slate-600">{copy.nextSteps}</p>
        </section>
      </div>
    </main>
  );
}
