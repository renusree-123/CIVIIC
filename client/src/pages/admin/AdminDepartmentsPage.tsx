import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Input } from '../../components/Input';
import { LoadingIndicator } from '../../components/LoadingIndicator';
import {
  ApiError,
  createDepartmentRequest,
  fetchAdminDepartmentsRequest,
  updateDepartmentRequest,
} from '../../services/api';
import type { AdminDepartment } from '../../types/admin';

type ModalMode =
  | { kind: 'closed' }
  | { kind: 'create' }
  | { kind: 'edit'; department: AdminDepartment };

export function AdminDepartmentsPage() {
  const [departments, setDepartments] = useState<AdminDepartment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [modalMode, setModalMode] = useState<ModalMode>({ kind: 'closed' });
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [slaHours, setSlaHours] = useState('72');
  const [isActive, setIsActive] = useState(true);

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadDepartments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchAdminDepartmentsRequest(false);
      setDepartments(res.departments);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load municipal departments.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDepartments();
  }, [loadDepartments]);

  function openCreateModal() {
    setName('');
    setCode('');
    setDescription('');
    setContactEmail('');
    setContactPhone('');
    setSlaHours('72');
    setIsActive(true);
    setFormError(null);
    setModalMode({ kind: 'create' });
  }

  function openEditModal(dept: AdminDepartment) {
    setName(dept.name);
    setCode(dept.code);
    setDescription(dept.description);
    setContactEmail(dept.contactEmail ?? '');
    setContactPhone(dept.contactPhone ?? '');
    setSlaHours(String(dept.slaHours));
    setIsActive(dept.isActive);
    setFormError(null);
    setModalMode({ kind: 'edit', department: dept });
  }

  function closeModal() {
    if (isSubmitting) return;
    setModalMode({ kind: 'closed' });
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    const trimmedName = name.trim();
    const trimmedCode = code.trim().toUpperCase();
    const trimmedDescription = description.trim();
    const parsedSla = Number(slaHours);

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setFormError('Department name must be between 2 and 100 characters.');
      return;
    }

    if (!trimmedCode || trimmedCode.length > 20) {
      setFormError('Department code is required (max 20 characters).');
      return;
    }

    if (!trimmedDescription || trimmedDescription.length > 500) {
      setFormError('Department description is required (max 500 characters).');
      return;
    }

    if (!Number.isInteger(parsedSla) || parsedSla < 1) {
      setFormError('SLA hours must be a whole number of at least 1.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (modalMode.kind === 'create') {
        await createDepartmentRequest({
          name: trimmedName,
          code: trimmedCode,
          description: trimmedDescription,
          ...(contactEmail.trim() ? { contactEmail: contactEmail.trim() } : {}),
          ...(contactPhone.trim() ? { contactPhone: contactPhone.trim() } : {}),
          slaHours: parsedSla,
        });
        setSuccessMessage(`Department "${trimmedName}" created successfully.`);
      } else if (modalMode.kind === 'edit') {
        await updateDepartmentRequest(modalMode.department.id, {
          name: trimmedName,
          code: trimmedCode,
          description: trimmedDescription,
          contactEmail: contactEmail.trim() ? contactEmail.trim() : null,
          contactPhone: contactPhone.trim() ? contactPhone.trim() : null,
          slaHours: parsedSla,
          isActive,
        });
        setSuccessMessage(`Department "${trimmedName}" updated successfully.`);
      }

      setModalMode({ kind: 'closed' });
      await loadDepartments();
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : 'Unable to save department changes.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-blue-50/40 via-white to-slate-50/60 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col justify-between gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-white via-white to-blue-50/70 p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-800">
              Admin Workspace
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              Department Management
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Create, update, and manage municipal departments and service-level
              targets.
            </p>
          </div>
          <Button type="button" onClick={openCreateModal}>
            Create Department
          </Button>
        </header>

        {successMessage && (
          <p
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            {successMessage}
          </p>
        )}

        {isLoading ? (
          <LoadingIndicator label="Loading departments..." />
        ) : error ? (
          <div className="space-y-4 rounded-2xl border border-rose-200 bg-white p-6 shadow-xs">
            <ErrorMessage title="Unable to load departments" message={error} />
            <Button type="button" onClick={() => void loadDepartments()}>
              Retry
            </Button>
          </div>
        ) : departments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              No departments configured yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Create your first municipal department to begin assigning civic
              complaints.
            </p>
            <Button
              type="button"
              className="mt-4"
              onClick={openCreateModal}
            >
              Create Department
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Department</th>
                  <th className="px-5 py-3.5">Code</th>
                  <th className="px-5 py-3.5">Description</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">SLA</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {departments.map((dept) => (
                  <tr key={dept.id} className="hover:bg-blue-50/30">
                    <td className="px-5 py-4 font-semibold text-slate-900">
                      {dept.name}
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-800">
                        {dept.code}
                      </span>
                    </td>
                    <td className="max-w-xs px-5 py-4 text-slate-600">
                      <p className="line-clamp-2">{dept.description}</p>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600">
                      <div>{dept.contactEmail || '—'}</div>
                      <div className="text-slate-500">
                        {dept.contactPhone || '—'}
                      </div>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap text-slate-700">
                      {dept.slaHours}h
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          dept.isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {dept.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => openEditModal(dept)}
                      >
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalMode.kind !== 'closed' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dept-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2
                id="dept-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {modalMode.kind === 'create'
                  ? 'Create Department'
                  : `Edit ${modalMode.department.name}`}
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

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Department Name"
                  name="name"
                  placeholder="Roads & Infrastructure"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                <Input
                  label="Department Code"
                  name="code"
                  placeholder="ROADS"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="dept-description"
                  className="block text-sm font-medium text-slate-700"
                >
                  Description
                </label>
                <textarea
                  id="dept-description"
                  name="description"
                  rows={3}
                  placeholder="Describe the department's civic responsibilities..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  label="Contact Email"
                  name="contactEmail"
                  type="email"
                  placeholder="roads@civiic.local"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
                <Input
                  label="Contact Phone"
                  name="contactPhone"
                  type="tel"
                  placeholder="+91-80-12345678"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                />
                <Input
                  label="SLA Hours"
                  name="slaHours"
                  type="number"
                  min={1}
                  value={slaHours}
                  onChange={(e) => setSlaHours(e.target.value)}
                  required
                />
              </div>

              {modalMode.kind === 'edit' && (
                <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <input
                    id="dept-active"
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <label
                    htmlFor="dept-active"
                    className="text-sm font-medium text-slate-700"
                  >
                    Department is Active
                  </label>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <Button type="button" variant="outline" onClick={closeModal}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={isSubmitting}>
                  {modalMode.kind === 'create'
                    ? 'Save Department'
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
