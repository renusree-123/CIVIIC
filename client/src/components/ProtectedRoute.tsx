import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getDashboardPathForRole } from '../context/authContextValue';
import { useAuth } from '../hooks/useAuth';
import type { UserRole } from '../types/auth';
import { LoadingIndicator } from './LoadingIndicator';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children: ReactNode;
}

export function ProtectedRoute({
  allowedRoles,
  children,
}: ProtectedRouteProps) {
  const { user, isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <LoadingIndicator label="Verifying session..." fullPage />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDashboardPathForRole(user.role)} replace />;
  }

  return <>{children}</>;
}
