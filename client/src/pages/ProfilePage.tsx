import { type FormEvent, useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { ErrorMessage } from '../components/ErrorMessage';
import { Input } from '../components/Input';
import { getRoleLabel } from '../context/authContextValue';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../services/api';

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg
        className="h-4 w-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    );
  }
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

export function ProfilePage() {
  const { user, updateProfile, changePassword } = useAuth();

  // Profile state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [profileErrors, setProfileErrors] = useState<{
    name?: string;
    phone?: string;
  }>({});
  const [profileApiError, setProfileApiError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<{
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});
  const [passwordApiError, setPasswordApiError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    if (!isEditingProfile && user) {
      setName(user.name);
      setPhone(user.phone ?? '');
    }
  }, [user, isEditingProfile]);

  if (!user) {
    return null;
  }

  function handleStartEdit() {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone ?? '');
    setProfileErrors({});
    setProfileApiError(null);
    setProfileSuccess(null);
    setIsEditingProfile(true);
  }

  function handleCancelEdit() {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone ?? '');
    setProfileErrors({});
    setProfileApiError(null);
    setIsEditingProfile(false);
  }

  function validateProfileForm(): boolean {
    const errors: { name?: string; phone?: string } = {};
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      errors.name = 'Name must be at least 2 characters.';
    } else if (trimmedName.length > 100) {
      errors.name = 'Name cannot exceed 100 characters.';
    }

    if (trimmedPhone.length > 20) {
      errors.phone = 'Phone number cannot exceed 20 characters.';
    } else if (trimmedPhone.length > 0 && !PHONE_REGEX.test(trimmedPhone)) {
      errors.phone =
        'Please provide a valid phone number (7 to 20 characters).';
    }

    setProfileErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSavingProfile) return;

    setProfileApiError(null);
    setProfileSuccess(null);

    if (!validateProfileForm()) {
      return;
    }

    setIsSavingProfile(true);
    try {
      const trimmedPhone = phone.trim();
      await updateProfile({
        name: name.trim(),
        phone: trimmedPhone === '' ? null : trimmedPhone,
      });
      setIsEditingProfile(false);
      setProfileSuccess('Profile updated successfully.');
    } catch (err) {
      setProfileApiError(
        err instanceof ApiError
          ? err.message
          : 'Unable to update your profile right now.',
      );
    } finally {
      setIsSavingProfile(false);
    }
  }

  function validatePasswordForm(): boolean {
    const errors: {
      currentPassword?: string;
      newPassword?: string;
      confirmPassword?: string;
    } = {};

    if (!currentPassword) {
      errors.currentPassword = 'Current password is required.';
    }

    if (newPassword.length < 8) {
      errors.newPassword = 'New password must be at least 8 characters.';
    } else if (newPassword.length > 128) {
      errors.newPassword = 'New password cannot exceed 128 characters.';
    } else if (currentPassword && newPassword === currentPassword) {
      errors.newPassword =
        'New password must be different from your current password.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.';
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'New password and confirmation do not match.';
    }

    setPasswordErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isChangingPassword) return;

    setPasswordApiError(null);
    setPasswordSuccess(null);

    if (!validatePasswordForm()) {
      return;
    }

    setIsChangingPassword(true);
    try {
      await changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setPasswordErrors({});
      setPasswordSuccess(
        'Password updated successfully. Other active sessions have been signed out.',
      );
    } catch (err) {
      setPasswordApiError(
        err instanceof ApiError
          ? err.message
          : 'Unable to change your password right now.',
      );
    } finally {
      setIsChangingPassword(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-blue-50 via-white to-indigo-50 p-6 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">
              Account Settings
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              My Profile
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage your personal contact details and account security.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 self-start rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-blue-800 shadow-xs">
            {getRoleLabel(user.role)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile Information Card */}
        <section
          aria-labelledby="profile-info-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2
                id="profile-info-heading"
                className="text-lg font-semibold text-slate-900"
              >
                Profile Information
              </h2>
              <p className="text-xs text-slate-500">
                Your name and contact phone used across CIVIIC.
              </p>
            </div>
            {!isEditingProfile && (
              <Button
                type="button"
                variant="outline"
                onClick={handleStartEdit}
                className="px-3 py-1.5 text-xs"
              >
                Edit Profile
              </Button>
            )}
          </div>

          <div className="mt-5 space-y-4">
            {profileSuccess && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
              >
                <span>{profileSuccess}</span>
              </div>
            )}

            <ErrorMessage
              title="Profile update failed"
              message={profileApiError}
            />

            {!isEditingProfile ? (
              <dl className="space-y-4">
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <dt className="text-xs font-medium text-slate-500">
                    Full Name
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-900">
                    {user.name}
                  </dd>
                </div>

                <div className="rounded-xl bg-slate-50 p-3.5">
                  <dt className="text-xs font-medium text-slate-500">
                    Email Address (Read-only)
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-slate-700">
                    {user.email}
                  </dd>
                </div>

                <div className="rounded-xl bg-slate-50 p-3.5">
                  <dt className="text-xs font-medium text-slate-500">
                    Phone Number
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900">
                    {user.phone ? user.phone : 'Not provided'}
                  </dd>
                </div>

                <div className="rounded-xl bg-slate-50 p-3.5">
                  <dt className="text-xs font-medium text-slate-500">
                    Account Role
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900">
                    {getRoleLabel(user.role)}
                  </dd>
                </div>
              </dl>
            ) : (
              <form
                onSubmit={handleProfileSubmit}
                noValidate
                className="space-y-4"
              >
                <Input
                  label="Full Name"
                  name="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  error={profileErrors.name}
                  required
                  autoComplete="name"
                />

                <Input
                  label="Email Address"
                  name="email"
                  type="email"
                  value={user.email}
                  disabled
                  readOnly
                  helperText="Email address cannot be changed."
                  className="bg-slate-100 text-slate-500"
                />

                <Input
                  label="Phone Number"
                  name="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 123-4567"
                  error={profileErrors.phone}
                  helperText="Optional. Leave blank to clear your phone number."
                  autoComplete="tel"
                />

                <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  Account Role:{' '}
                  <span className="font-semibold text-slate-900">
                    {getRoleLabel(user.role)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button type="submit" isLoading={isSavingProfile}>
                    {isSavingProfile ? 'Saving...' : 'Save Changes'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCancelEdit}
                    disabled={isSavingProfile}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </div>
        </section>

        {/* Change Password Card */}
        <section
          aria-labelledby="change-password-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="border-b border-slate-100 pb-4">
            <h2
              id="change-password-heading"
              className="text-lg font-semibold text-slate-900"
            >
              Change Password
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Use a strong password of at least 8 characters. Changing your
              password signs out other active sessions.
            </p>
          </div>

          <form
            onSubmit={handlePasswordSubmit}
            noValidate
            className="mt-5 space-y-4"
          >
            {passwordSuccess && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
              >
                <span>{passwordSuccess}</span>
              </div>
            )}

            <ErrorMessage
              title="Password update failed"
              message={passwordApiError}
            />

            <div className="relative">
              <Input
                label="Current Password"
                name="currentPassword"
                type={showCurrentPassword ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                error={passwordErrors.currentPassword}
                autoComplete="current-password"
                className="pr-10"
              />
              <button
                type="button"
                aria-label={
                  showCurrentPassword
                    ? 'Hide current password'
                    : 'Show current password'
                }
                onClick={() => setShowCurrentPassword((prev) => !prev)}
                className="absolute right-3 top-9 text-slate-400 hover:text-slate-600"
              >
                <EyeIcon open={showCurrentPassword} />
              </button>
            </div>

            <div className="relative">
              <Input
                label="New Password"
                name="newPassword"
                type={showNewPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                error={passwordErrors.newPassword}
                helperText="Minimum 8 characters, different from your current password."
                autoComplete="new-password"
                className="pr-10"
              />
              <button
                type="button"
                aria-label={
                  showNewPassword ? 'Hide new password' : 'Show new password'
                }
                onClick={() => setShowNewPassword((prev) => !prev)}
                className="absolute right-3 top-9 text-slate-400 hover:text-slate-600"
              >
                <EyeIcon open={showNewPassword} />
              </button>
            </div>

            <div className="relative">
              <Input
                label="Confirm New Password"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                error={passwordErrors.confirmPassword}
                autoComplete="new-password"
                className="pr-10"
              />
              <button
                type="button"
                aria-label={
                  showConfirmPassword
                    ? 'Hide confirm password'
                    : 'Show confirm password'
                }
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute right-3 top-9 text-slate-400 hover:text-slate-600"
              >
                <EyeIcon open={showConfirmPassword} />
              </button>
            </div>

            <div className="pt-2">
              <Button type="submit" isLoading={isChangingPassword}>
                {isChangingPassword ? 'Updating Password...' : 'Change Password'}
              </Button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
