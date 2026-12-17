import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { clientEnv } from '../config/env';
import {
  getDashboardPathForRole,
  getRoleLabel,
} from '../context/authContextValue';
import { useAuth } from '../hooks/useAuth';
import { Button } from './Button';
import { NotificationBell } from './NotificationBell';

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
      navigate('/login');
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sky-700 text-xs font-extrabold text-white">
              CV
            </span>
            <span>{clientEnv.VITE_APP_NAME}</span>
          </Link>
          <nav className="hidden items-center gap-4 text-sm font-medium text-slate-600 sm:flex">
            <Link to="/" className="hover:text-slate-900">
              Home
            </Link>
            {isAuthenticated && user && (
              <Link
                to={getDashboardPathForRole(user.role)}
                className="hover:text-slate-900"
              >
                Dashboard
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {isAuthenticated && user ? (
            <>
              <NotificationBell />
              <div className="hidden items-center gap-2 text-sm sm:flex">
                <span className="font-medium text-slate-800">{user.name}</span>
                <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                  {getRoleLabel(user.role)}
                </span>
              </div>
              <Button
                variant="outline"
                onClick={handleLogout}
                isLoading={isLoggingOut}
              >
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-sky-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-sky-800"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
