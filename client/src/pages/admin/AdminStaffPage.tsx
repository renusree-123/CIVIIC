import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Input } from '../../components/Input';
import { LoadingIndicator } from '../../components/LoadingIndicator';
import { useAuth } from '../../hooks/useAuth';
import {
  ApiError,
  createStaffRequest,
  fetchAdminDepartmentsRequest,
  fetchAdminStaffRequest,
  updateStaffRequest,
} from '../../services/api';
import type { AdminDepartment, AdminStaff } from '../../types/admin';

type ModalMode =
  | { kind: 'closed' }
  | { kind: 'create' }
  | { kind: 'edit'; staff: AdminStaff };

type StatusFilter = 'all' | 'active' | 'inactive';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminStaffPage() {
  const { user } = useAuth();

  const [staffList, setStaffList] = useState<AdminStaff[]>([]);
  const [departments, setDepartments] = useState<AdminDepartment[]>([]);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [modalMode, setModalMode] = useState<ModalMode>({ kind: 'closed' });
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [phone, setPhone] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeDepartments = useMemo(
    () => departments.filter((dept) => dept.isActive),
    [departments],
  );

  const departmentNameMap = useMemo(() => {
    const map = new Map<string, AdminDepartment>();
    for (const dept of departments) {
      map.set(dept.id, dept);
    }
    return map;
  }, [departments]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [deptRes, staffRes] = await Promise.all([
        fetchAdminDepartmentsRequest(false),
        fetchAdminStaffRequest({
          activeOnly: statusFilter === 'active',
          ...(departmentFilter ? { departmentId: departmentFilter } : {}),
        }),
      ]);

      setDepartments(deptRes.departments);
      const filteredStaff =
        statusFilter === 'inactive'
          ? staffRes.staff.filter((member) => !member.isActive)
          : staffRes.staff;
      setStaffList(filteredStaff);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load department staff.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [departmentFilter, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openCreateModal() {
    setName('');
    setEmail('');
    setPassword('');
    setDepartmentId(activeDepartments[0]?.id ?? '');
    setPhone('');
    setIsActive(true);
    setFormError(null);
    setModalMode({ kind: 'create' });
  }

  function openEditModal(member: AdminStaff) {
    if (user?.id && member.id === user.id) {
      return;
    }
    setName(member.name);
    setEmail(member.email);
    setPassword('');
    setDepartmentId(member.departmentId ?? '');
    setPhone(member.phone ?? '');
    setIsActive(member.isActive);
    setFormError(null);
    setModalMode({ kind: 'edit', staff: member });
  }

  function closeModal() {
    if (isSubmitting) return;
    setPassword('');
    setModalMode({ kind: 'closed' });
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setFormError('Full name must be between 2 and 100 characters.');
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setFormError('Please provide a valid email address.');
      return;
    }

    if (!departmentId) {
      setFormError('Please select an active department.');
      return;
    }

    if (trimmedPhone.length > 20) {
      setFormError('Phone number cannot exceed 20 characters.');
      return;
    }

    if (modalMode.kind === 'create') {
      if (password.length < 8 || password.length > 128) {
        setFormError('Initial password must be between 8 and 128 characters.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (modalMode.kind === 'create') {
        await createStaffRequest({
          name: trimmedName,
          email: trimmedEmail,
          password,
          departmentId,
          ...(trimmedPhone ? { phone: trimmedPhone } : {}),
        });
        setPassword('');
        setSuccessMessage(
          `Staff account for "${trimmedName}" created successfully.`,
        );
      } else if (modalMode.kind === 'edit') {
        await updateStaffRequest(modalMode.staff.id, {
          name: trimmedName,
          email: trimmedEmail,
          departmentId,
          phone: trimmedPhone ? trimmedPhone : null,
          isActive,
        });
        setSuccessMessage(
          `Staff account for "${trimmedName}" updated successfully.`,
        );
      }

      setModalMode({ kind: 'closed' });
      await loadData();
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : 'Unable to save staff account changes.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleResetFilters() {
    setDepartmentFilter('');
    setStatusFilter('all');
  }

  const hasActiveFilters = Boolean(departmentFilter) || statusFilter !== 'all';

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-blue-50/40 via-white to-slate-50/60 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col justify-between gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-white via-white to-blue-50/70 p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-800">
              Admin Workspace
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              Staff Management
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Create and manage department staff accounts, department
              assignments, and account status.
            </p>
          </div>
          <Button type="button" onClick={openCreateModal}>
            Create Staff
          </Button>
        </header>

        <section
          aria-label="Staff filters"
          className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:flex-row sm:items-end"
        >
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="staff-department-filter"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Filter by Department
            </label>
            <select
              id="staff-department-filter"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
            >
              <option value="">All Departments</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                  {dept.isActive ? '' : ' (Inactive)'}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full space-y-1.5 sm:w-56">
            <label
              htmlFor="staff-status-filter"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Account Status
            </label>
            <select
              id="staff-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
            >
              <option value="all">All (Active & Inactive)</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="outline"
              onClick={handleResetFilters}
            >
              Reset Filters
            </Button>
          )}
        </section>

        {successMessage && (
          <p
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            {successMessage}
          </p>
        )}

        {isLoading ? (
          <LoadingIndicator label="Loading staff accounts..." />
        ) : error ? (
          <div className="space-y-4 rounded-2xl border border-rose-200 bg-white p-6 shadow-xs">
            <ErrorMessage title="Unable to load staff" message={error} />
            <Button type="button" onClick={() => void loadData()}>
              Retry
            </Button>
          </div>
        ) : staffList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              {hasActiveFilters
                ? 'No staff accounts match the selected filters.'
                : 'No department staff accounts found.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {hasActiveFilters
                ? 'Try clearing your filters or selecting another department.'
                : 'Create a staff account to assign civic complaints to department personnel.'}
            </p>
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                onClick={handleResetFilters}
              >
                Reset Filters
              </Button>
            ) : (
              <Button
                type="button"
                className="mt-4"
                onClick={openCreateModal}
              >
                Create Staff
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Staff Member</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Department</th>
                  <th className="px-5 py-3.5">Phone</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffList.map((member) => {
                  const dept = member.departmentId
                    ? departmentNameMap.get(member.departmentId)
                    : undefined;
                  const isSelf = Boolean(user?.id && member.id === user.id);

                  return (
                    <tr key={member.id} className="hover:bg-blue-50/30">
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        {member.name}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {member.email}
                      </td>
                      <td className="px-5 py-4">
                        {dept ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">
                            {dept.name}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-slate-600">
                        {member.phone || '—'}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            member.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {member.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isSelf}
                          title={
                            isSelf
                              ? 'You cannot edit your own account'
                              : undefined
                          }
                          onClick={() => openEditModal(member)}
                        >
                          Edit
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalMode.kind !== 'closed' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="staff-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2
                id="staff-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {modalMode.kind === 'create'
                  ? 'Create Staff Account'
                  : `Edit ${modalMode.staff.name}`}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
              <ErrorMessage title="Save failed" message={formError} />

              <Input
                label="Full Name"
                name="name"
                placeholder="Priya Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />

              <Input
                label="Email Address"
                name="email"
                type="email"
                placeholder="priya.sharma@civiic.gov"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              {modalMode.kind === 'create' && (
                <Input
                  label="Initial Password"
                  name="password"
                  type="password"
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="staff-department"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Department
                  </label>
                  <select
                    id="staff-department"
                    name="departmentId"
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
                    required
                  >
                    <option value="">Select an active department</option>
                    {activeDepartments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name} ({dept.code})
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  label="Phone (Optional)"
                  name="phone"
                  type="tel"
                  placeholder="+91-9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              {modalMode.kind === 'edit' && (
                <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <input
                    id="staff-active"
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <label
                    htmlFor="staff-active"
                    className="text-sm font-medium text-slate-700"
                  >
                    Account is Active
                  </label>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <Button type="button" variant="outline" onClick={closeModal}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={isSubmitting}>
                  {modalMode.kind === 'create'
                    ? 'Create Staff'
                    : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
