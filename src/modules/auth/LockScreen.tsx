import React, { useState } from 'react';
import { Lock, LogOut, Unlock } from 'lucide-react';
import { AlertBanner, PrimaryButton } from '../../components/ui/Primitives';
import { ShopLogo } from '../../components/ui/ShopLogo';
import { useAuth } from '../../contexts/AuthContext';
import { ClientApiError } from '../../lib/api';
import type { Language } from '../../types/app';

export const LockScreen: React.FC<{ lang: Language }> = ({ lang }) => {
  const { user, unlockScreen, logout, authStatus, logoVersion } = useAuth();
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password) {
      setError(lang === 'bn' ? 'পাসওয়ার্ড লিখুন।' : 'Enter your password.');
      return;
    }
    setSubmitting(true);
    try {
      await unlockScreen(password);
      setPassword('');
    } catch (err) {
      if (err instanceof ClientApiError) {
        setError(lang === 'bn' ? err.payload.message_bn : err.payload.message_en);
      } else {
        setError(lang === 'bn' ? 'পাসওয়ার্ড সঠিক নয়।' : 'Incorrect password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/90 p-4 backdrop-blur-md">
      <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-7 text-slate-100 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <ShopLogo
            hasLogo={Boolean(authStatus?.has_logo)}
            logoVersion={logoVersion}
            size={42}
            alt="Shop Logo"
          />
          <div className="mt-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#1FBBE8]/15 text-[#1FBBE8]">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-lg font-bold">
            {lang === 'bn' ? 'অ্যাকাউন্ট লক করা আছে' : 'Session Locked'}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {user?.full_name} ({user?.username})
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {lang === 'bn'
              ? 'সংবেদনশীল ব্যবসায়িক তথ্য সুরক্ষিত রাখা হয়েছে। চালিয়ে যেতে পাসওয়ার্ড দিন।'
              : 'Sensitive business data is hidden. Enter your password to resume.'}
          </p>
        </div>

        {error && (
          <div className="mt-4">
            <AlertBanner variant="error" message={error} />
          </div>
        )}

        <form onSubmit={handleUnlock} className="mt-5 space-y-3">
          <input
            type="password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={lang === 'bn' ? 'আপনার পাসওয়ার্ড' : 'Your password'}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus:border-[#1FBBE8] focus:outline-none"
          />
          <PrimaryButton type="submit" disabled={submitting} className="w-full justify-center py-2.5">
            <Unlock className="h-4 w-4" />
            <span>
              {submitting
                ? lang === 'bn'
                  ? 'আনলক হচ্ছে...'
                  : 'Unlocking...'
                : lang === 'bn'
                  ? 'আনলক করুন'
                  : 'Unlock'}
            </span>
          </PrimaryButton>
          <button
            type="button"
            onClick={() => void logout()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'লগআউট করুন' : 'Sign Out'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
