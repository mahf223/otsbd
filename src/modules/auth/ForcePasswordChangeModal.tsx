import React, { useState } from 'react';
import { KeyRound, LogOut } from 'lucide-react';
import { AlertBanner, PrimaryButton } from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { ClientApiError } from '../../lib/api';
import { phase6Api } from '../../lib/phase6-api';
import type { Language } from '../../types/app';

export const ForcePasswordChangeModal: React.FC<{ lang: Language }> = ({ lang }) => {
  const { user, refreshMe, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!currentPassword || !newPassword || newPassword !== confirmPassword) {
      setError(
        lang === 'bn'
          ? 'সঠিক বর্তমান পাসওয়ার্ড ও মিলানো নতুন পাসওয়ার্ড লিখুন।'
          : 'Enter your current password and matching new passwords.'
      );
      return;
    }
    setSubmitting(true);
    try {
      await phase6Api.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      await refreshMe();
    } catch (err) {
      if (err instanceof ClientApiError) {
        setError(lang === 'bn' ? err.payload.message_bn : err.payload.message_en);
      } else {
        setError(lang === 'bn' ? 'পাসওয়ার্ড পরিবর্তন করা যায়নি।' : 'Failed to change password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {lang === 'bn' ? 'পাসওয়ার্ড পরিবর্তন আবশ্যক' : 'Password Change Required'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {user?.full_name} ({user?.username})
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
          {lang === 'bn'
            ? 'নিরাপত্তার জন্য সফটওয়্যার ব্যবহার শুরু করার আগে অনুগ্রহ করে নতুন পাসওয়ার্ড সেট করুন।'
            : 'For security, please set a new password before continuing.'}
        </p>

        {error && (
          <div className="mt-3">
            <AlertBanner variant="error" message={error} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'বর্তমান / অস্থায়ী পাসওয়ার্ড' : 'Current / Temporary Password'}
            </label>
            <input
              type="password"
              autoFocus
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'নতুন পাসওয়ার্ড' : 'New Password'}
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm New Password'}
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'লগআউট' : 'Sign Out'}</span>
            </button>
            <PrimaryButton type="submit" disabled={submitting} className="flex-1 justify-center py-2">
              {submitting
                ? lang === 'bn'
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : lang === 'bn'
                  ? 'পাসওয়ার্ড সংরক্ষণ করুন'
                  : 'Save Password'}
            </PrimaryButton>
          </div>
        </form>
      </div>
    </div>
  );
};
