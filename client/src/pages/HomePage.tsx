import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { clientEnv } from '../config/env';
import { getDashboardPathForRole } from '../context/authContextValue';
import { useAuth } from '../hooks/useAuth';
import { fetchHealthRequest } from '../services/api';
import type { HealthData } from '../types/auth';

type HealthState =
  | { kind: 'loading' }
  | { kind: 'ok'; data: HealthData }
  | { kind: 'error'; message: string };

const BENEFITS = [
  {
    title: 'Easy Issue Reporting',
    description:
      'Submit structured civic complaints with category, priority, photos, and exact coordinates in under a minute.',
    icon: (
      <svg
        aria-hidden="true"
        className="h-5 w-5 text-blue-700"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 4v16m8-8H4"
        />
      </svg>
    ),
  },
  {
    title: 'Transparent Progress Tracking',
    description:
      'Follow every report from submission through department review and resolution with clear status updates.',
    icon: (
      <svg
        aria-hidden="true"
        className="h-5 w-5 text-indigo-700"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
    ),
  },
  {
    title: 'Community Participation',
    description:
      'Upvote shared neighborhood priorities and collaborate through issue comments while protecting citizen privacy.',
    icon: (
      <svg
        aria-hidden="true"
        className="h-5 w-5 text-sky-700"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
        />
      </svg>
    ),
  },
] as const;

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Report',
    description:
      'Citizens submit civic complaints with descriptions, photos and locations.',
  },
  {
    step: '02',
    title: 'Review',
    description:
      'Relevant departments review and manage complaints.',
  },
  {
    step: '03',
    title: 'Resolve',
    description:
      'Citizens track progress until resolution.',
  },
] as const;

const ROLES = [
  {
    name: 'Citizen',
    badge: 'Community',
    description:
      'Report civic issues, track grievance resolution status, upvote neighborhood priorities, and receive transparent updates.',
    icon: (
      <svg
        aria-hidden="true"
        className="h-6 w-6 text-blue-700"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
        />
      </svg>
    ),
  },
  {
    name: 'Department Staff',
    badge: 'Operations',
    description:
      'Review assigned municipal grievances, update field progress, and resolve departmental issues.',
    icon: (
      <svg
        aria-hidden="true"
        className="h-6 w-6 text-indigo-700"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
        />
      </svg>
    ),
  },
  {
    name: 'Admin',
    badge: 'Governance',
    description:
      'Oversee departments, assign incoming issues, moderate discussions, and govern platform operations.',
    icon: (
      <svg
        aria-hidden="true"
        className="h-6 w-6 text-sky-700"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
        />
      </svg>
    ),
  },
] as const;

export function HomePage() {
  const [health, setHealth] = useState<HealthState>({ kind: 'loading' });
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      try {
        const data = await fetchHealthRequest(controller.signal);
        setHealth({ kind: 'ok', data });
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Unable to reach API';
        setHealth({ kind: 'error', message });
      }
    }

    void checkHealth();

    return () => controller.abort();
  }, []);

  const primaryCtaTo =
    isAuthenticated && user
      ? user.role === 'citizen'
        ? '/issues/report'
        : getDashboardPathForRole(user.role)
      : '/register';

  const secondaryCtaTo =
    isAuthenticated && user
      ? user.role === 'citizen'
        ? '/issues'
        : getDashboardPathForRole(user.role)
      : '/login';

  return (
    <div className="bg-white text-slate-900">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-blue-50/70 via-white to-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-gradient-to-br from-blue-100/70 to-indigo-100/60 blur-3xl"
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-12 lg:py-24">
          <div className="space-y-6 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-800">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
              Civic engagement, made simpler
            </span>

            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Your City. Your Voice.{' '}
              <span className="bg-gradient-to-r from-blue-700 to-indigo-600 bg-clip-text text-transparent">
                Better Together.
              </span>
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              CIVIIC connects citizens directly with municipal government
              departments to report local infrastructure problems, track
              progress transparently, and resolve civic grievances faster.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={primaryCtaTo}
                className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-blue-800 hover:to-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                Report an Issue
              </Link>
              <Link
                to={secondaryCtaTo}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-blue-300 hover:bg-blue-50/40"
              >
                Explore Issues
              </Link>
              {isAuthenticated && user ? (
                <Link
                  to={getDashboardPathForRole(user.role)}
                  className="px-3 py-2 text-sm font-semibold text-blue-700 hover:text-blue-800"
                >
                  Go to Dashboard →
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="px-3 py-2 text-sm font-semibold text-blue-700 hover:text-blue-800"
                >
                  Sign in →
                </Link>
              )}
            </div>
          </div>

          {/* Decorative Right-Side Visual + Live Backend Health */}
          <div className="lg:col-span-5">
            <div className="relative rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/90 via-white to-indigo-50/80 p-6 shadow-md">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                      Platform Status
                    </p>
                    <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                      {clientEnv.VITE_APP_NAME}
                    </h2>
                  </div>
                  <span className="rounded-lg bg-blue-700 px-2.5 py-1 text-xs font-bold text-white">
                    API v1
                  </span>
                </div>

                {/* Live Backend API Health */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Backend API Health
                  </p>
                  <div className="mt-2.5">
                    {health.kind === 'loading' && (
                      <p className="text-sm text-slate-600">
                        Checking API connection...
                      </p>
                    )}
                    {health.kind === 'ok' && (
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            Connected ({health.data.status})
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span>
                            Service: <code>{health.data.service}</code>
                          </span>
                          <span>
                            Env: <code>{health.data.environment}</code>
                          </span>
                        </div>
                      </div>
                    )}
                    {health.kind === 'error' && (
                      <p className="text-sm text-rose-700">
                        API unreachable ({health.message}). Start the backend
                        server to verify proxy connectivity.
                      </p>
                    )}
                  </div>
                </div>

                {/* Decorative Workflow Preview */}
                <div className="grid grid-cols-3 gap-2.5 pt-1">
                  {HOW_IT_WORKS_STEPS.map((item) => (
                    <div
                      key={item.step}
                      className="rounded-xl border border-slate-200/80 bg-white/90 p-3 text-center shadow-xs"
                    >
                      <span className="text-xs font-bold text-blue-700">
                        {item.step}
                      </span>
                      <p className="mt-1 text-xs font-semibold text-slate-800">
                        {item.title}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Benefits */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Why CIVIIC
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Built for transparent civic collaboration
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {BENEFITS.map((benefit) => (
            <article
              key={benefit.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-blue-200 hover:shadow-sm"
            >
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
                {benefit.icon}
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                {benefit.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {benefit.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-slate-200/80 bg-gradient-to-b from-slate-50/80 to-blue-50/40">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
              How It Works
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              From neighborhood report to resolution
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-700 to-indigo-600 text-xs font-bold text-white">
                  {item.step}
                </span>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Platform Roles */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Platform Roles
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Designed for every civic stakeholder
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {ROLES.map((role) => (
            <article
              key={role.name}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-blue-200 hover:shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50">
                    {role.icon}
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    {role.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">
                  {role.name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {role.description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50/70">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-6 py-10 sm:flex-row sm:items-center">
          <div>
            <p className="text-base font-bold text-slate-900">
              {clientEnv.VITE_APP_NAME}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Civic Issue &amp; Grievance Management Platform
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-5 text-sm font-medium text-slate-600"
          >
            <Link to="/" className="hover:text-blue-700">
              Home
            </Link>
            {isAuthenticated && user ? (
              <Link
                to={getDashboardPathForRole(user.role)}
                className="hover:text-blue-700"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="hover:text-blue-700">
                  Sign in
                </Link>
                <Link to="/register" className="hover:text-blue-700">
                  Citizen Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}
