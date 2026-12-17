import { NavLink } from 'react-router-dom';
import {
  getDashboardPathForRole,
  getRoleLabel,
} from '../context/authContextValue';
import { useAuth } from '../hooks/useAuth';
import type { UserRole } from '../types/auth';

interface NavItem {
  label: string;
  to: string;
  roles: UserRole[];
}

export function Sidebar() {
  const { user } = useAuth();

  if (!user) {
    return null;
  }

  const navItems: NavItem[] = [
    {
      label: 'Overview',
      to: getDashboardPathForRole(user.role),
      roles: ['citizen', 'department_staff', 'admin'],
    },
    {
      label: 'Report Issue',
      to: '/issues/report',
      roles: ['citizen'],
    },
    {
      label: 'My Issues',
      to: '/issues/my',
      roles: ['citizen'],
    },
    {
      label: 'Public Issues',
      to: '/issues',
      roles: ['citizen'],
    },
    {
      label: 'Department Queue',
      to: '/staff/issues',
      roles: ['department_staff'],
    },
    {
      label: 'Admin Console',
      to: '/dashboard/admin',
      roles: ['admin'],
    },
    {
      label: 'Manage Issues',
      to: '/admin/issues',
      roles: ['admin'],
    },
    {
      label: 'Manage Departments',
      to: '/admin/departments',
      roles: ['admin'],
    },
    {
      label: 'Manage Staff',
      to: '/admin/staff',
      roles: ['admin'],
    },
    {
      label: 'Profile',
      to: '/profile',
      roles: ['citizen', 'department_staff', 'admin'],
    },
  ];

  const visibleItems = navItems.filter((item) =>
    item.roles.includes(user.role),
  );

  return (
    <aside
      aria-label="Sidebar navigation"
      className="w-full shrink-0 border-b border-slate-200 bg-white md:w-64 md:border-r md:border-b-0"
    >
      <div className="p-4">
        <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
          {getRoleLabel(user.role)} Workspace
        </p>
        <nav className="mt-3 flex flex-row gap-1 overflow-x-auto md:flex-col">
          {visibleItems.map((item) => (
            <NavLink
              key={`${item.label}-${item.to}`}
              to={item.to}
              end
              className={({ isActive }) =>
                `whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </aside>
  );
}
