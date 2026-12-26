import React, { useCallback, useEffect, useState } from 'react';
import { Download, Eye, Search, ShieldAlert, X } from 'lucide-react';
import {
  AlertBanner,
  SecondaryButton,
  SectionCard,
} from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { formatDateTime, toLocalDigits } from '../../i18n/translations';
import { phase6Api, type AuditLogItem, type SecurityEventItem } from '../../lib/phase6-api';
import type { Language, NumeralFormat } from '../../types/app';

export const AuditLogsModule: React.FC<{
  lang: Language;
  numeralFormat: NumeralFormat;
}> = ({ lang, numeralFormat }) => {
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState<'audit' | 'security'>('audit');
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [securityEvents, setSecurityEvents] = useState<SecurityEventItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      if (tab === 'audit') {
        const res = await phase6Api.searchAuditLogs({
          q: q.trim() || undefined,
          module: moduleFilter || undefined,
          result: resultFilter || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          page,
          limit: 25,
        });
        setLogs(res.items);
        setTotal(res.pagination.total);
      } else {
        const sec = await phase6Api.listSecurityEvents(100);
        setSecurityEvents(sec);
      }
    } catch {
      setError(lang === 'bn' ? 'লগ তথ্য লোড করা যায়নি।' : 'Failed to load logs.');
    }
  }, [tab, q, moduleFilter, resultFilter, dateFrom, dateTo, page, lang]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalPages = Math.max(1, Math.ceil(total / 25));

  return (
    <div className="space-y-6">
      {error && <AlertBanner variant="error" message={error} />}

      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 flex items-start gap-2.5">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#0A7B9C] dark:text-[#1FBBE8]" />
        <span>
          {lang === 'bn'
            ? 'সুরক্ষিত অডিট লগ: অ্যাপ্লিকেশনের ভেতর থেকে কোনো লগ সম্পাদনা বা মুছে ফেলা যায় না এবং পাসওয়ার্ড/টোকেন স্বয়ংক্রিয়ভাবে গোপন রাখা হয়। তবে কম্পিউটারের অপারেটিং সিস্টেম অ্যাডমিনিস্ট্রেটর অ্যাক্সেসের বিরুদ্ধে স্থানীয় SQLite ফাইল সম্পূর্ণ অপরিবর্তনীয় নয়।'
            : 'Immutable-style log: entries cannot be edited or deleted from inside the app and secrets are automatically redacted. Note: local SQLite files are not tamper-proof against OS-level administrator access.'}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              tab === 'audit'
                ? 'bg-[#0A7B9C] text-white dark:bg-[#1FBBE8] dark:text-slate-950'
                : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {lang === 'bn' ? 'কার্যক্রম লগ (Audit Logs)' : 'Audit Logs'}
          </button>
          <button
            type="button"
            onClick={() => setTab('security')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              tab === 'security'
                ? 'bg-[#0A7B9C] text-white dark:bg-[#1FBBE8] dark:text-slate-950'
                : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {lang === 'bn' ? 'নিরাপত্তা ঘটনাসমূহ' : 'Security Events'}
          </button>
        </div>

        {tab === 'audit' && hasPermission('audit.export') && (
          <SecondaryButton
            type="button"
            onClick={() =>
              void phase6Api.exportAuditLogsCsv({
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                module: moduleFilter || undefined,
                result: resultFilter || undefined,
                q: q.trim() || undefined,
              })
            }
            className="text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'CSV এক্সপোর্ট' : 'Export CSV'}</span>
          </SecondaryButton>
        )}
      </div>

      {tab === 'audit' ? (
        <SectionCard
          title={lang === 'bn' ? 'কার্যক্রম ইতিহাস' : 'Activity History'}
          subtitle={
            lang === 'bn'
              ? `মোট ${toLocalDigits(total, numeralFormat)} টি রেকর্ড`
              : `${total} record(s)`
          }
        >
          <div className="mb-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder={lang === 'bn' ? 'বিবরণ, অ্যাকশন বা ইউজার...' : 'Search description, action, user...'}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <select
              value={moduleFilter}
              onChange={(e) => {
                setModuleFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">{lang === 'bn' ? 'সকল মডিউল' : 'All Modules'}</option>
              <option value="AUTH">AUTH</option>
              <option value="USERS">USERS</option>
              <option value="ROLES">ROLES</option>
              <option value="SALES">SALES</option>
              <option value="BACKUP">BACKUP</option>
              <option value="SETTINGS">SETTINGS</option>
            </select>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="mb-3 flex gap-2 text-xs">
            {['', 'SUCCESS', 'FAILURE', 'BLOCKED'].map((resVal) => (
              <button
                key={resVal || 'ALL'}
                type="button"
                onClick={() => {
                  setResultFilter(resVal);
                  setPage(1);
                }}
                className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                  resultFilter === resVal
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {resVal || (lang === 'bn' ? 'সকল ফলাফল' : 'All Results')}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="py-2 pr-3">{lang === 'bn' ? 'সময়' : 'Time'}</th>
                  <th className="py-2 pr-3">{lang === 'bn' ? 'ব্যবহারকারী' : 'User'}</th>
                  <th className="py-2 pr-3">{lang === 'bn' ? 'মডিউল / অ্যাকশন' : 'Module / Action'}</th>
                  <th className="py-2 pr-3">{lang === 'bn' ? 'বিবরণ' : 'Description'}</th>
                  <th className="py-2 pr-3">{lang === 'bn' ? 'ফলাফল' : 'Result'}</th>
                  <th className="py-2 text-right">{lang === 'bn' ? 'বিস্তারিত' : 'Detail'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">
                      {formatDateTime(l.created_at, lang, numeralFormat)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-700 dark:text-slate-300">
                      {l.username_snapshot || l.actor_name}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{l.action}</div>
                      <div className="text-[10px] text-slate-500">{l.module || l.entity_type}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300">
                      {lang === 'bn' ? l.summary_bn : l.summary_en}
                    </td>
                    <td className="py-2.5 pr-3 font-medium">
                      <span
                        className={
                          l.result === 'BLOCKED' || l.result === 'FAILURE'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {l.result || 'SUCCESS'}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(l)}
                        className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>
                {lang === 'bn'
                  ? `পৃষ্ঠা ${toLocalDigits(page, numeralFormat)} / ${toLocalDigits(totalPages, numeralFormat)}`
                  : `Page ${page} of ${totalPages}`}
              </span>
              <div className="flex gap-2">
                <SecondaryButton disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="py-1 px-2.5 text-xs">
                  {lang === 'bn' ? 'পূর্ববর্তী' : 'Prev'}
                </SecondaryButton>
                <SecondaryButton disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="py-1 px-2.5 text-xs">
                  {lang === 'bn' ? 'পরবর্তী' : 'Next'}
                </SecondaryButton>
              </div>
            </div>
          )}
        </SectionCard>
      ) : (
        <SectionCard title={lang === 'bn' ? 'নিরাপত্তা ঘটনাসমূহ (অপরিবর্তনীয়)' : 'Security Events (Immutable)'}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="py-2 pr-3">{lang === 'bn' ? 'সময়' : 'Time'}</th>
                  <th className="py-2 pr-3">{lang === 'bn' ? 'ধরন' : 'Event'}</th>
                  <th className="py-2 pr-3">{lang === 'bn' ? 'ব্যবহারকারী' : 'Username'}</th>
                  <th className="py-2 pr-3">{lang === 'bn' ? 'বিবরণ' : 'Detail'}</th>
                  <th className="py-2">{lang === 'bn' ? 'ফলাফল' : 'Result'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {securityEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">
                      {formatDateTime(ev.created_at, lang, numeralFormat)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-semibold">{ev.event_type}</td>
                    <td className="py-2.5 pr-3 font-mono">{ev.username_attempted || '-'}</td>
                    <td className="py-2.5 pr-3">{lang === 'bn' ? ev.detail_bn : ev.detail_en}</td>
                    <td className="py-2.5 font-medium">{ev.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {/* Detail Drawer */}
      {selectedLog && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/50">
          <div className="h-full w-full max-w-lg overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-bold">{selectedLog.action}</h3>
                <p className="text-xs text-slate-500">
                  {formatDateTime(selectedLog.created_at, lang, numeralFormat)} · {selectedLog.username_snapshot || selectedLog.actor_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 text-xs font-medium text-slate-800 dark:text-slate-200">
              {lang === 'bn' ? selectedLog.summary_bn : selectedLog.summary_en}
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1 text-[11px] font-bold uppercase text-slate-500">
                  {lang === 'bn' ? 'পূর্বের অবস্থা (Before)' : 'Before'}
                </div>
                <pre className="max-h-56 overflow-auto rounded-lg bg-slate-100 p-3 font-mono text-[11px] dark:bg-slate-950">
                  {selectedLog.before_json ? selectedLog.before_json : '—'}
                </pre>
              </div>
              <div>
                <div className="mb-1 text-[11px] font-bold uppercase text-slate-500">
                  {lang === 'bn' ? 'পরবর্তী অবস্থা (After)' : 'After'}
                </div>
                <pre className="max-h-56 overflow-auto rounded-lg bg-slate-100 p-3 font-mono text-[11px] dark:bg-slate-950">
                  {selectedLog.after_json ? selectedLog.after_json : '—'}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
