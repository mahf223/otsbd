import React, { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { AlertBanner, PrimaryButton, SecondaryButton } from './Primitives';
import { ClientApiError } from '../../lib/api';
import { phase2Api } from '../../lib/phase2-api';
import { toLocalDigits } from '../../i18n/translations';
import type { Language, NumeralFormat } from '../../types/app';
import type { CsvImportResult, CsvPreviewResult } from '../../types/phase2';

export function CsvImportModal({
  open,
  entity,
  sampleHeader,
  lang,
  numeralFormat,
  onClose,
  onImported,
}: {
  open: boolean;
  entity: 'products' | 'customers' | 'suppliers';
  sampleHeader: string;
  lang: Language;
  numeralFormat: NumeralFormat;
  onClose: () => void;
  onImported: (result: CsvImportResult) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<CsvPreviewResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const resetAndClose = () => {
    setCsvText('');
    setFileName('');
    setPreview(null);
    setError(null);
    onClose();
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setPreview(null);
    setFileName(file.name);
    const text = await file.text();
    setCsvText(text);
    setLoading(true);
    try {
      const result = await phase2Api.previewCsv(entity, text);
      setPreview(result);
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'CSV ফাইল যাচাই করা যায়নি।'
            : 'Could not validate CSV file.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!csvText || !preview || preview.valid_count === 0) return;
    setImporting(true);
    setError(null);
    try {
      const result = await phase2Api.importCsv(entity, csvText);
      onImported(result);
      resetAndClose();
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'ইমপোর্ট সম্পন্ন করা যায়নি।'
            : 'Import failed.'
      );
    } finally {
      setImporting(false);
    }
  };

  const title =
    entity === 'products'
      ? lang === 'bn'
        ? 'CSV থেকে পণ্য ইমপোর্ট'
        : 'Import Products from CSV'
      : entity === 'customers'
        ? lang === 'bn'
          ? 'CSV থেকে ক্রেতা ইমপোর্ট'
          : 'Import Customers from CSV'
        : lang === 'bn'
          ? 'CSV থেকে সরবরাহকারী ইমপোর্ট'
          : 'Import Suppliers from CSV';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
            <div className="font-semibold text-slate-800 dark:text-slate-200">
              {lang === 'bn' ? 'প্রয়োজনীয় CSV কলাম (UTF-8):' : 'Expected CSV Header (UTF-8):'}
            </div>
            <div className="mt-1 overflow-x-auto font-mono text-[11px]">{sampleHeader}</div>
            <div className="mt-1">
              {lang === 'bn'
                ? 'বিদ্যমান কোনো রেকর্ড স্বয়ংক্রিয়ভাবে ওভাররাইট করা হবে না; ডুপ্লিকেট সারিগুলো নিরাপদে বাদ যাবে।'
                : 'Existing records are never silently overwritten; duplicate rows are safely skipped.'}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFile}
              className="hidden"
            />
            <SecondaryButton type="button" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" />
              <span>{lang === 'bn' ? 'স্থানীয় CSV ফাইল নির্বাচন করুন' : 'Select Local CSV File'}</span>
            </SecondaryButton>
            {fileName && (
              <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                {fileName}
              </span>
            )}
          </div>

          {error && <AlertBanner variant="error" message={error} />}

          {loading && (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'ফাইল যাচাই করা হচ্ছে...' : 'Validating CSV rows...'}
            </p>
          )}

          {preview && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <span>
                  {lang === 'bn' ? 'মোট সারি:' : 'Total:'}{' '}
                  <strong className="font-mono tabular-nums">
                    {toLocalDigits(preview.total_rows, numeralFormat)}
                  </strong>
                </span>
                <span className="text-emerald-700 dark:text-emerald-400">
                  {lang === 'bn' ? 'বৈধ:' : 'Valid:'}{' '}
                  <strong className="font-mono tabular-nums">
                    {toLocalDigits(preview.valid_count, numeralFormat)}
                  </strong>
                </span>
                <span className="text-amber-700 dark:text-amber-400">
                  {lang === 'bn' ? 'ডুপ্লিকেট (বাদ যাবে):' : 'Duplicates (skip):'}{' '}
                  <strong className="font-mono tabular-nums">
                    {toLocalDigits(preview.duplicate_count, numeralFormat)}
                  </strong>
                </span>
                <span className="text-red-700 dark:text-red-400">
                  {lang === 'bn' ? 'ত্রুটি:' : 'Errors:'}{' '}
                  <strong className="font-mono tabular-nums">
                    {toLocalDigits(preview.error_count, numeralFormat)}
                  </strong>
                </span>
              </div>

              <div className="max-h-64 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">{lang === 'bn' ? 'নাম' : 'Name'}</th>
                      <th className="px-3 py-2">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                      <th className="px-3 py-2">{lang === 'bn' ? 'বার্তা' : 'Message'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {preview.rows.slice(0, 100).map((r) => (
                      <tr key={r.row_number}>
                        <td className="px-3 py-2 font-mono tabular-nums text-slate-500">
                          {toLocalDigits(r.row_number, numeralFormat)}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200">
                          {String(r.data.name_bn ?? r.data.name ?? r.data.company_name ?? '—')}
                        </td>
                        <td
                          className={`px-3 py-2 font-medium ${
                            r.status === 'valid'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : r.status === 'duplicate'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {r.status === 'valid'
                            ? lang === 'bn'
                              ? 'বৈধ'
                              : 'Valid'
                            : r.status === 'duplicate'
                              ? lang === 'bn'
                                ? 'ডুপ্লিকেট'
                                : 'Duplicate'
                              : lang === 'bn'
                                ? 'ত্রুটি'
                                : 'Error'}
                        </td>
                        <td className="px-3 py-2 text-slate-500 dark:text-slate-400">{r.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <SecondaryButton type="button" onClick={resetAndClose} disabled={importing}>
            {lang === 'bn' ? 'বাতিল' : 'Cancel'}
          </SecondaryButton>
          <PrimaryButton
            type="button"
            onClick={handleConfirm}
            disabled={!preview || preview.valid_count === 0 || importing}
          >
            {importing
              ? lang === 'bn'
                ? 'ইমপোর্ট হচ্ছে...'
                : 'Importing...'
              : lang === 'bn'
                ? `${toLocalDigits(preview?.valid_count ?? 0, numeralFormat)}টি রেকর্ড ইমপোর্ট করুন`
                : `Import ${preview?.valid_count ?? 0} Valid Rows`}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
