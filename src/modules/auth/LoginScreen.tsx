import React, { useState } from 'react';
import { Eye, EyeOff, Globe, KeyRound, Lock, MonitorDown, ShieldCheck, User } from 'lucide-react';
import { DownloadAppModal } from '../../components/ui/DownloadAppModal';
import { AlertBanner, BrandLogo, PrimaryButton } from '../../components/ui/Primitives';
import { ShopLogo } from '../../components/ui/ShopLogo';
import { useAuth } from '../../contexts/AuthContext';
import { ClientApiError } from '../../lib/api';
import { phase6Api } from '../../lib/phase6-api';
import type { Language } from '../../types/app';

const REMEMBER_USERNAME_KEY = 'ots_last_username';

export const LoginScreen: React.FC<{
  lang: Language;
  onToggleLanguage: () => void;
  shopName: string;
  hasLogo: boolean;
}> = ({ lang, onToggleLanguage, shopName, hasLogo }) => {
  const { applyAuthenticatedSession, sessionNotice, clearSessionNotice, logoVersion } = useAuth();
  const [username, setUsername] = useState<string>(() => {
    try {
      return window.localStorage.getItem(REMEMBER_USERNAME_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [rememberUsername, setRememberUsername] = useState<boolean>(() => Boolean(username));
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Offline Recovery Code mode
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [recoverySuccess, setRecoverySuccess] = useState<string | null>(null);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRecoverySuccess(null);
    clearSessionNotice();
    if (!username.trim() || !password) {
      setError(
        lang === 'bn'
          ? 'ব্যবহারকারীর নাম ও পাসওয়ার্ড লিখুন।'
          : 'Please enter your username and password.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await phase6Api.login(username.trim(), password);
      try {
        // Only store the plain username when opted in — NEVER store passwords or tokens
        if (rememberUsername) {
          window.localStorage.setItem(REMEMBER_USERNAME_KEY, username.trim());
        } else {
          window.localStorage.removeItem(REMEMBER_USERNAME_KEY);
        }
      } catch {
        // Ignore storage restrictions
      }
      setPassword('');
      await applyAuthenticatedSession(res);
    } catch (err) {
      if (err instanceof ClientApiError) {
        setError(lang === 'bn' ? err.payload.message_bn : err.payload.message_en);
      } else {
        setError(lang === 'bn' ? 'ভুল ব্যবহারকারীর নাম বা পাসওয়ার্ড।' : 'Invalid username or password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRecoverySuccess(null);
    if (!username.trim() || !recoveryCode.trim() || !newPassword) {
      setError(lang === 'bn' ? 'সকল তথ্য পূরণ করুন।' : 'Please fill in all fields.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError(lang === 'bn' ? 'নতুন পাসওয়ার্ড দুটি মেলেনি।' : 'New passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await phase6Api.recoverAccount({
        username: username.trim(),
        recovery_code: recoveryCode.trim(),
        new_password: newPassword,
        confirm_password: confirmNewPassword,
      });
      setRecoveryMode(false);
      setRecoveryCode('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPassword('');
      setRecoverySuccess(
        lang === 'bn'
          ? 'পাসওয়ার্ড রিসেট সম্পন্ন হয়েছে। নতুন পাসওয়ার্ড দিয়ে লগইন করুন।'
          : 'Password reset successful. Sign in with your new password.'
      );
    } catch (err) {
      if (err instanceof ClientApiError) {
        setError(lang === 'bn' ? err.payload.message_bn : err.payload.message_en);
      } else {
        setError(lang === 'bn' ? 'রিকভারি কোডটি সঠিক নয়।' : 'Invalid or already used recovery code.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShopLogo
              hasLogo={hasLogo}
              logoVersion={logoVersion}
              size={42}
              alt={shopName || 'OTS Business Desk'}
            />
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                OTS Business Desk
              </h1>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {shopName || (lang === 'bn' ? 'রিটেইল সংস্করণ · অফলাইন' : 'Retail Edition · Offline')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleLanguage}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'EN' : 'বাংলা'}</span>
          </button>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {recoveryMode
              ? lang === 'bn'
                ? 'রিকভারি কোড দিয়ে পাসওয়ার্ড রিসেট'
                : 'Reset Password with Recovery Code'
              : lang === 'bn'
                ? 'লগইন'
                : 'Sign In'}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {recoveryMode
              ? lang === 'bn'
                ? 'অ্যাকাউন্ট তৈরির সময় সংরক্ষিত একটি অব্যবহৃত রিকভারি কোড লিখুন।'
                : 'Enter an unused offline recovery code saved during setup.'
              : lang === 'bn'
                ? 'আপনার স্থানীয় ব্যবহারকারীর নাম ও পাসওয়ার্ড দিয়ে প্রবেশ করুন।'
                : 'Enter your local username and password to continue.'}
          </p>
        </div>

        <div className="mt-4 space-y-3">
          {sessionNotice && <AlertBanner variant="info" message={sessionNotice} />}
          {recoverySuccess && <AlertBanner variant="success" message={recoverySuccess} />}
          {error && <AlertBanner variant="error" message={error} />}
        </div>

        {!recoveryMode ? (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ব্যবহারকারীর নাম' : 'Username'}
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: admin' : 'e.g. admin'}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-[#0A7B9C] focus:outline-none focus:ring-2 focus:ring-[#1FBBE8]/25 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 focus:border-[#0A7B9C] focus:outline-none focus:ring-2 focus:ring-[#1FBBE8]/25 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={rememberUsername}
                  onChange={(e) => setRememberUsername(e.target.checked)}
                  className="rounded border-slate-300 text-[#0A7B9C] focus:ring-[#1FBBE8]"
                />
                <span>{lang === 'bn' ? 'ব্যবহারকারীর নাম মনে রাখুন' : 'Remember username'}</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setRecoveryMode(true);
                  setError(null);
                }}
                className="font-medium text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
              >
                {lang === 'bn' ? 'রিকভারি কোড?' : 'Recovery code?'}
              </button>
            </div>

            <PrimaryButton type="submit" disabled={submitting} className="w-full justify-center py-2.5">
              <ShieldCheck className="h-4 w-4" />
              <span>
                {submitting
                  ? lang === 'bn'
                    ? 'যাচাই হচ্ছে...'
                    : 'Signing in...'
                  : lang === 'bn'
                    ? 'লগইন করুন'
                    : 'Sign In'}
              </span>
            </PrimaryButton>
          </form>
        ) : (
          <form onSubmit={handleRecover} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ব্যবহারকারীর নাম' : 'Username'}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'রিকভারি কোড (একবার ব্যবহারযোগ্য)' : 'Recovery Code (Single-Use)'}
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                  placeholder="XXXX-XXXX-XXXX"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 font-mono text-sm uppercase tracking-wider text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'নতুন পাসওয়ার্ড' : 'New Password'}
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm New Password'}
              </label>
              <input
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setRecoveryMode(false);
                  setError(null);
                }}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                {lang === 'bn' ? 'ফিরে যান' : 'Back'}
              </button>
              <PrimaryButton type="submit" disabled={submitting} className="flex-1 justify-center py-2.5">
                {submitting
                  ? lang === 'bn'
                    ? 'রিসেট হচ্ছে...'
                    : 'Resetting...'
                  : lang === 'bn'
                    ? 'পাসওয়ার্ড রিসেট'
                    : 'Reset Password'}
              </PrimaryButton>
            </div>
          </form>
        )}

        <div className="mt-6 border-t border-slate-100 pt-4 text-center text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <div>
            {lang === 'bn'
              ? 'সম্পূর্ণ অফলাইন · পাসওয়ার্ড শুধু আপনার কম্পিউটারে নিরাপদভাবে সংরক্ষিত'
              : '100% Offline · Credentials stay strictly on your local computer'}
          </div>
          <div className="mt-2.5 inline-flex items-center justify-center gap-2 font-semibold text-slate-700 dark:text-slate-300">
            <BrandLogo size={20} />
            <span>অর্গানিক ট্রাফিক সলিউশন বিডি</span>
          </div>
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setDownloadModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1FBBE8]/40 bg-[#1FBBE8]/10 px-3 py-1.5 text-[11px] font-semibold text-[#086580] transition-colors hover:bg-[#1FBBE8]/20 dark:bg-[#1FBBE8]/15 dark:text-[#66d7f5] cursor-pointer"
            >
              <MonitorDown className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'পিসির জন্য ডাউনলোড করুন' : 'Download for PC'}</span>
            </button>
          </div>
        </div>
      </div>

      <DownloadAppModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        lang={lang}
      />
    </div>
  );
};
