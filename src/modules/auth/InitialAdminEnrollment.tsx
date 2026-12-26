import React, { useState } from 'react';
import { Check, Copy, Eye, EyeOff, Globe, Printer, ShieldAlert, ShieldCheck } from 'lucide-react';
import { BusinessLogoUploader } from '../../components/ui/BusinessLogoUploader';
import { AlertBanner, BrandLogo, PrimaryButton } from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { ClientApiError } from '../../lib/api';
import { apiFetch } from '../../lib/api-transport';
import { phase6Api, type AuthUser } from '../../lib/phase6-api';
import type { Language } from '../../types/app';

export const InitialAdminEnrollment: React.FC<{
  lang: Language;
  onToggleLanguage: () => void;
  shopName: string;
}> = ({ lang, onToggleLanguage, shopName }) => {
  const { applyAuthenticatedSession, bumpLogoVersion } = useAuth();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('admin');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [logoBase64, setLogoBase64] = useState<string | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [logoWarning, setLogoWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // One-time recovery codes reveal screen before entering app
  const [enrolledPayload, setEnrolledPayload] = useState<{
    token: string;
    user: AuthUser;
    permissions: string[];
    recovery_codes: string[];
  } | null>(null);
  const [savedConfirmed, setSavedConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || !username.trim() || !password) {
      setError(lang === 'bn' ? 'সকল আবশ্যক তথ্য পূরণ করুন।' : 'Please complete all required fields.');
      return;
    }
    if (password !== confirmPassword) {
      setError(lang === 'bn' ? 'পাসওয়ার্ড দুটি মেলেনি।' : 'Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await phase6Api.enrollOwner({
        full_name: fullName.trim(),
        username: username.trim().toLowerCase(),
        phone: phone.trim(),
        password,
        confirm_password: confirmPassword,
      });

      // Upload staged optional shop logo immediately using the issued token
      // (without calling refreshAuthStatus yet so the recovery codes screen stays open)
      if (logoBase64) {
        try {
          const uploadRes = await apiFetch('/api/settings/business/logo', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${res.token}`,
            },
            body: JSON.stringify({ image_base64: logoBase64 }),
          });
          if (!uploadRes.ok) {
            throw new Error('logo upload failed');
          }
          bumpLogoVersion();
        } catch {
          setLogoWarning(
            lang === 'bn'
              ? 'অ্যাকাউন্ট তৈরি হয়েছে, তবে লোগোটি আপলোড হয়নি। পরে সেটিংস থেকে আপনার দোকানের লোগো যোগ করতে পারবেন।'
              : 'Account created, but the logo could not be uploaded. You can add it later in Settings.'
          );
        }
      }

      setEnrolledPayload({
        token: res.token,
        user: res.user,
        permissions: res.permissions,
        recovery_codes: res.recovery_codes,
      });
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      if (err instanceof ClientApiError) {
        setError(lang === 'bn' ? err.payload.message_bn : err.payload.message_en);
      } else {
        setError(lang === 'bn' ? 'সুপার অ্যাডমিন তৈরি করা যায়নি।' : 'Failed to create initial administrator.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!enrolledPayload) return;
    try {
      await navigator.clipboard.writeText(enrolledPayload.recovery_codes.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in restricted iframes
    }
  };

  if (enrolledPayload) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
        <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {lang === 'bn'
                  ? 'অফলাইন রিকভারি কোডসমূহ সংরক্ষণ করুন'
                  : 'Save Your Offline Recovery Codes'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'এই কোডগুলো শুধুমাত্র একবার দেখানো হচ্ছে। পাসওয়ার্ড ভুলে গেলে এগুলো প্রয়োজন হবে।'
                  : 'Shown only once. Store them safely offline in case you forget your password.'}
              </p>
            </div>
          </div>

          {logoWarning && (
            <div className="mt-4">
              <AlertBanner variant="info" message={logoWarning} />
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
            {enrolledPayload.recovery_codes.map((code) => (
              <div
                key={code}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-center font-mono text-sm font-semibold tracking-wider text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              >
                {code}
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 ots-no-print">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'সব কোড কপি করুন' : 'Copy All'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'প্রিন্ট করুন' : 'Print'}</span>
            </button>
          </div>

          <label className="mt-5 flex cursor-pointer items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200 ots-no-print">
            <input
              type="checkbox"
              checked={savedConfirmed}
              onChange={(e) => setSavedConfirmed(e.target.checked)}
              className="mt-0.5 rounded border-amber-400"
            />
            <span>
              {lang === 'bn'
                ? 'আমি এই একক-ব্যবহারযোগ্য রিকভারি কোডগুলো নিরাপদ অফলাইন স্থানে সংরক্ষণ করেছি।'
                : 'I have saved these single-use recovery codes in a safe offline location.'}
            </span>
          </label>

          <div className="mt-5 ots-no-print">
            <PrimaryButton
              type="button"
              disabled={!savedConfirmed}
              onClick={() => void applyAuthenticatedSession(enrolledPayload)}
              className="w-full justify-center py-2.5"
            >
              {lang === 'bn' ? 'OTS Business Desk-এ প্রবেশ করুন' : 'Enter OTS Business Desk'}
            </PrimaryButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo size={42} />
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                {lang === 'bn' ? 'প্রাথমিক সুপার অ্যাডমিন সেটআপ' : 'Initial Administrator Setup'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {shopName || 'OTS Business Desk'}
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

        <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50/70 p-3 text-xs text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200 flex items-start gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            {lang === 'bn'
              ? 'ব্যবসায়িক তথ্য সুরক্ষিত রাখতে একটি স্থানীয় সুপার অ্যাডমিন অ্যাকাউন্ট তৈরি করুন। এটি শুধুমাত্র একবার চালু থাকবে এবং পূর্ববর্তী কোনো তথ্য মুছবে না।'
              : 'Create your local Super Admin account to protect your business records. This one-time enrollment preserves all existing data.'}
          </span>
        </div>

        {error && (
          <div className="mt-4">
            <AlertBanner variant="error" message={error} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'পূর্ণ নাম *' : 'Full Name *'}
              </label>
              <input
                type="text"
                autoFocus
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: মো. রফিকুল ইসলাম' : 'e.g. Owner Name'}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ব্যবহারকারীর নাম *' : 'Username *'}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'মোবাইল নম্বর (ঐচ্ছিক)' : 'Phone (Optional)'}
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'শক্তিশালী পাসওয়ার্ড *' : 'Password *'}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-9 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'পাসওয়ার্ড নিশ্চিত করুন *' : 'Confirm Password *'}
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <BusinessLogoUploader
            lang={lang}
            compact
            previewDataUrl={logoPreviewUrl}
            onFileSelected={(b64, dataUrl) => {
              setLogoBase64(b64);
              setLogoPreviewUrl(dataUrl);
            }}
            onRemove={() => {
              setLogoBase64(null);
              setLogoPreviewUrl(null);
            }}
          />

          <PrimaryButton type="submit" disabled={submitting} className="w-full justify-center py-2.5">
            <ShieldCheck className="h-4 w-4" />
            <span>
              {submitting
                ? lang === 'bn'
                  ? 'অ্যাকাউন্ট তৈরি হচ্ছে...'
                  : 'Creating Admin...'
                : lang === 'bn'
                  ? 'সুপার অ্যাডমিন তৈরি করুন'
                  : 'Create Super Admin'}
            </span>
          </PrimaryButton>
        </form>
      </div>
    </div>
  );
};
