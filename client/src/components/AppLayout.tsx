import type { ReactNode } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

interface AppLayoutProps {
  children: ReactNode;
  showSidebar?: boolean;
}

export function AppLayout({ children, showSidebar = true }: AppLayoutProps) {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <div className="mx-auto flex max-w-7xl flex-col md:flex-row">
        {showSidebar && isAuthenticated && <Sidebar />}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
