import React, { useId, useState } from 'react';
import { Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import type { Language } from '../../types/app';
import { useAssetUrl } from '../../hooks/useAssetUrl';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

interface BusinessLogoUploaderProps {
  lang: Language;
  /** True when a logo is currently stored on the server */
  hasServerLogo?: boolean;
  /** Cache-busting version incremented after upload/delete */
  logoVersion?: number;
  /** Local preview data URL (used before account creation or right after selection) */
  previewDataUrl?: string | null;
  /** Disable actions (e.g. missing permission) */
  disabled?: boolean;
  /** Show compact styling suitable for forms/modals */
  compact?: boolean;
  /** Optional custom heading */
  title?: string;
  /** Optional helper description */
  description?: string;
  /** Called with base64 string (without data URL prefix) and full data URL when user picks a valid file */
  onFileSelected: (base64: string, dataUrl: string) => void | Promise<void>;
  /** Called when user clicks Remove Logo */
  onRemove?: () => void | Promise<void>;
}

/**
 * Reusable offline business/shop logo picker with PNG/JPG/WEBP validation (max 2 MB),
 * live preview, change, and remove controls.
 */
export const BusinessLogoUploader: React.FC<BusinessLogoUploaderProps> = ({
  lang,
  hasServerLogo = false,
  logoVersion = 0,
  previewDataUrl = null,
  disabled = false,
  compact = false,
  title,
  description,
  onFileSelected,
  onRemove,
}) => {
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const serverLogoSrc = useAssetUrl(
    !previewDataUrl && hasServerLogo ? `/api/settings/business/logo?v=${logoVersion}` : null
  );
  const imgSrc = previewDataUrl || serverLogoSrc;
  const showPreview = Boolean(imgSrc) && !imgFailed;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input so selecting the same file again still triggers onChange
    e.target.value = '';
    if (!file) return;

    setLocalError(null);
    if (!ALLOWED_TYPES.includes(file.type)) {
      setLocalError(
        lang === 'bn'
          ? 'শুধুমাত্র PNG, JPG বা WEBP ফরম্যাটের ছবি নির্বাচন করুন।'
          : 'Please choose a PNG, JPG, or WEBP image file.'
      );
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setLocalError(
        lang === 'bn'
          ? 'লোগো ফাইলের সর্বোচ্চ আকার ২ MB হতে পারবে।'
          : 'Logo file must be 2 MB or smaller.'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      if (!base64) return;
      setBusy(true);
      setImgFailed(false);
      try {
        await onFileSelected(base64, dataUrl);
      } catch (err) {
        setLocalError(
          err instanceof Error
            ? err.message
            : lang === 'bn'
              ? 'লোগো সংরক্ষণ করা যায়নি।'
              : 'Failed to save logo.'
        );
      } finally {
        setBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemove = async () => {
    if (!onRemove) return;
    setLocalError(null);
    setBusy(true);
    try {
      await onRemove();
      setImgFailed(false);
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'লোগো সরানো যায়নি।'
            : 'Failed to remove logo.'
      );
    } finally {
      setBusy(false);
    }
  };

  const boxSize = compact ? 'h-16 w-16' : 'h-20 w-20';

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700/80 dark:bg-slate-950/40">
      <div className="flex flex-wrap items-center gap-4">
        <div
          className={`flex ${boxSize} shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900`}
        >
          {showPreview ? (
            <img
              src={imgSrc}
              alt={lang === 'bn' ? 'দোকানের লোগো' : 'Shop Logo'}
              onError={() => setImgFailed(true)}
              className="h-full w-full object-contain p-1"
            />
          ) : (
            <ImageIcon className="h-7 w-7 text-slate-400" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              {title || (lang === 'bn' ? 'দোকান / ব্যবসা প্রতিষ্ঠানের লোগো (ঐচ্ছিক)' : 'Shop / Business Logo (Optional)')}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {description ||
                (lang === 'bn'
                  ? 'PNG, JPG বা WEBP (সর্বোচ্চ ২ MB)। এই লোগো আপনার ড্যাশবোর্ড, চালান ও রিপোর্টে দেখানো হবে এবং সম্পূর্ণ আপনার কম্পিউটারে সংরক্ষিত থাকবে।'
                  : 'PNG, JPG, or WEBP (max 2 MB). Shown on your dashboard, invoices, and reports. Stored strictly offline on this computer.')}
            </p>
          </div>

          {!disabled && (
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor={inputId}
                className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 ${
                  busy ? 'pointer-events-none opacity-60' : 'cursor-pointer'
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {busy
                    ? lang === 'bn'
                      ? 'প্রক্রিয়া হচ্ছে...'
                      : 'Saving...'
                    : showPreview
                      ? lang === 'bn'
                        ? 'লোগো পরিবর্তন করুন'
                        : 'Change Logo'
                      : lang === 'bn'
                        ? 'লোগো যোগ করুন'
                        : 'Add Logo'}
                </span>
                <input
                  id={inputId}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={busy}
                  onChange={handleChange}
                />
              </label>

              {showPreview && onRemove && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRemove()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'লোগো সরান' : 'Remove'}</span>
                </button>
              )}
            </div>
          )}

          {localError && (
            <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">{localError}</p>
          )}
        </div>
      </div>
    </div>
  );
};
