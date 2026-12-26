import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { AlertBanner, PrimaryButton, SecondaryButton } from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { ClientApiError } from '../../lib/api';
import { phase6Api } from '../../lib/phase6-api';
import type { Language } from '../../types/app';

export const ReauthModal: React.FC<{ lang: Language }> = ({ lang }) => {
  const { reauthOpen, resolveReauth, user } = useAuth();
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!reauthOpen) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password) {
      setError(lang === 'bn' ? 'পাসওয়ার্ড লিখুন।' : 'Enter your password.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await phase6Api.reauth(password);
      setPassword('');
      resolveReauth(true, res.last_reauth_at);
    } catch (err) {
      if (err instanceof ClientApiError) {
        setError(lang === 'bn' ? err.payload.message_bn : err.payload.message_en);
      } else {
        setError(lang === 'bn' ? 'পাসওয়ার্ড যাচাই ব্যর্থ হয়েছে।' : 'Verification failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1FBBE8]/15 text-[#0A7B9C] dark:text-[#1FBBE8]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {lang === 'bn' ? 'পরিচয় পুনরায় যাচাই করুন' : 'Confirm Your Password'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {user?.username}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
          {lang === 'bn'
            ? 'এই সংবেদনশীল কাজটি সম্পন্ন করতে আপনার বর্তমান পাসওয়ার্ড নিশ্চিত করুন।'
            : 'Please re-enter your current password to authorize this sensitive action.'}
        </p>

        {error && (
          <div className="mt-3">
            <AlertBanner variant="error" message={error} />
          </div>
        )}

        <form onSubmit={handleConfirm} className="mt-4 space-y-3">
          <input
            type="password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={lang === 'bn' ? 'বর্তমান পাসওয়ার্ড' : 'Current password'}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <div className="flex items-center justify-end gap-2">
            <SecondaryButton
              type="button"
              onClick={() => {
                setPassword('');
                setError(null);
                resolveReauth(false);
              }}
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={submitting}>
              {submitting
                ? lang === 'bn'
                  ? 'যাচাই হচ্ছে...'
                  : 'Verifying...'
                : lang === 'bn'
                  ? 'যাচাই করুন'
                  : 'Verify'}
            </PrimaryButton>
          </div>
        </form>
      </div>
    </div>
  );
};
