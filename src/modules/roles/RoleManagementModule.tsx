import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Lock, Plus, Save, Search, Trash2, Users } from 'lucide-react';
import {
  AlertBanner,
  ConfirmDialog,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
} from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { toLocalDigits } from '../../i18n/translations';
import { ClientApiError } from '../../lib/api';
import { phase6Api, type PermissionItem, type RoleItem } from '../../lib/phase6-api';
import type { Language, NumeralFormat } from '../../types/app';

const MODULE_LABELS: Record<string, { bn: string; en: string }> = {
  dashboard: { bn: 'ড্যাশবোর্ড', en: 'Dashboard' },
  products: { bn: 'পণ্য', en: 'Products' },
  categories: { bn: 'ক্যাটাগরি', en: 'Categories' },
  customers: { bn: 'ক্রেতা', en: 'Customers' },
  suppliers: { bn: 'সরবরাহকারী', en: 'Suppliers' },
  sales: { bn: 'বিক্রয় ও পিওএস', en: 'Sales & POS' },
  purchases: { bn: 'ক্রয়', en: 'Purchases' },
  inventory: { bn: 'ইনভেন্টরি', en: 'Inventory' },
  payments: { bn: 'পেমেন্ট', en: 'Payments' },
  income: { bn: 'আয়', en: 'Income' },
  expenses: { bn: 'ব্যয়', en: 'Expenses' },
  cashbook: { bn: 'ক্যাশ বুক', en: 'Cash Book' },
  reports: { bn: 'রিপোর্ট', en: 'Reports' },
  analytics: { bn: 'বিশ্লেষণ', en: 'Analytics' },
  backup: { bn: 'ব্যাকআপ', en: 'Backup' },
  users: { bn: 'ব্যবহারকারী', en: 'Users' },
  roles: { bn: 'রোল', en: 'Roles' },
  audit: { bn: 'কার্যক্রম লগ', en: 'Audit' },
  settings: { bn: 'সেটিংস', en: 'Settings' },
};

export const RoleManagementModule: React.FC<{
  lang: Language;
  numeralFormat: NumeralFormat;
}> = ({ lang, numeralFormat }) => {
  const { requestReauth } = useAuth();
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [draftPerms, setDraftPerms] = useState<Set<string>>(new Set());
  const [dirty, setDirty] = useState(false);
  const [permQuery, setPermQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Create/duplicate role modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newNameBn, setNewNameBn] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newDescBn, setNewDescBn] = useState('');
  const [newDescEn, setNewDescEn] = useState('');
  const [newSeedPerms, setNewSeedPerms] = useState<string[]>([]);
  const [pendingRoleSwitch, setPendingRoleSwitch] = useState<RoleItem | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [rList, pList] = await Promise.all([phase6Api.listRoles(), phase6Api.listPermissions()]);
      setRoles(rList);
      setPermissions(pList);
      setSelectedRoleId((prev) => {
        const current = rList.find((r) => r.id === prev) ?? rList[0] ?? null;
        if (current) {
          setDraftPerms(new Set(current.permissions));
          setDirty(false);
          return current.id;
        }
        return null;
      });
    } catch (err) {
      const text = err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Failed to load roles';
      setMessage({ type: 'error', text });
    }
  }, [lang]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) ?? null,
    [roles, selectedRoleId]
  );

  const groupedPermissions = useMemo(() => {
    const q = permQuery.trim().toLowerCase();
    const map = new Map<string, PermissionItem[]>();
    for (const p of permissions) {
      if (
        q &&
        !p.key.toLowerCase().includes(q) &&
        !p.label_bn.toLowerCase().includes(q) &&
        !p.label_en.toLowerCase().includes(q) &&
        !p.module.toLowerCase().includes(q)
      ) {
        continue;
      }
      const list = map.get(p.module) ?? [];
      list.push(p);
      map.set(p.module, list);
    }
    return Array.from(map.entries());
  }, [permissions, permQuery]);

  const applyRoleSelection = (role: RoleItem) => {
    setSelectedRoleId(role.id);
    setDraftPerms(new Set(role.permissions));
    setDirty(false);
    setMessage(null);
  };

  const handleSelectRole = (role: RoleItem) => {
    if (dirty && role.id !== selectedRoleId) {
      setPendingRoleSwitch(role);
      return;
    }
    applyRoleSelection(role);
  };

  const togglePerm = (key: string) => {
    if (selectedRole?.code === 'SUPER_ADMIN') return;
    setDraftPerms((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    setDirty(true);
  };

  const setModulePerms = (items: PermissionItem[], checked: boolean) => {
    if (selectedRole?.code === 'SUPER_ADMIN') return;
    setDraftPerms((prev) => {
      const next = new Set(prev);
      for (const p of items) {
        if (checked) next.add(p.key);
        else next.delete(p.key);
      }
      return next;
    });
    setDirty(true);
  };

  const handleSavePermissions = async () => {
    if (!selectedRole) return;
    setSaving(true);
    setMessage(null);
    try {
      const updated = await phase6Api.updateRolePermissions(selectedRole.id, Array.from(draftPerms));
      setRoles((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setDraftPerms(new Set(updated.permissions));
      setDirty(false);
      setMessage({
        type: 'success',
        text: lang === 'bn' ? 'অনুমতি ম্যাট্রিক্স সংরক্ষিত হয়েছে।' : 'Permission matrix saved.',
      });
    } catch (err) {
      if (err instanceof ClientApiError && err.payload.code === 'REAUTH_REQUIRED') {
        setSaving(false);
        const ok = await requestReauth();
        if (ok) await handleSavePermissions();
        return;
      }
      const text = err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Failed to save permissions';
      setMessage({ type: 'error', text });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await phase6Api.createRole({
        name_bn: newNameBn.trim(),
        name_en: newNameEn.trim(),
        description_bn: newDescBn.trim(),
        description_en: newDescEn.trim(),
        permission_keys: newSeedPerms,
      });
      setRoles((prev) => [...prev, created]);
      setSelectedRoleId(created.id);
      setDraftPerms(new Set(created.permissions));
      setDirty(false);
      setCreateOpen(false);
      setMessage({
        type: 'success',
        text: lang === 'bn' ? 'নতুন কাস্টম রোল তৈরি হয়েছে।' : 'Custom role created.',
      });
    } catch (err) {
      const text = err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Create failed';
      setMessage({ type: 'error', text });
    }
  };

  const handleDeleteRole = async (role: RoleItem) => {
    if (role.is_system_role || role.member_count > 0) return;
    try {
      await phase6Api.deleteRole(role.id);
      setMessage({
        type: 'success',
        text: lang === 'bn' ? 'কাস্টম রোল মুছে ফেলা হয়েছে।' : 'Custom role deleted.',
      });
      await loadData();
    } catch (err) {
      if (err instanceof ClientApiError && err.payload.code === 'REAUTH_REQUIRED') {
        const ok = await requestReauth();
        if (ok) await handleDeleteRole(role);
        return;
      }
      const text = err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Delete failed';
      setMessage({ type: 'error', text });
    }
  };

  return (
    <div className="space-y-6">
      {message && <AlertBanner variant={message.type} message={message.text} />}

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        {/* Role List */}
        <SectionCard
          title={lang === 'bn' ? 'রোলসমূহ' : 'Roles'}
          action={
            <button
              type="button"
              onClick={() => {
                setNewNameBn('');
                setNewNameEn('');
                setNewDescBn('');
                setNewDescEn('');
                setNewSeedPerms([]);
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0A7B9C] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#086580] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নতুন রোল' : 'New Role'}</span>
            </button>
          }
        >
          <div className="space-y-2">
            {roles.map((r) => {
              const active = r.id === selectedRoleId;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleSelectRole(r)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0A7B9C] bg-[#1FBBE8]/10 dark:border-[#1FBBE8]'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'bn' ? r.name_bn : r.name_en}
                    </span>
                    {r.is_system_role && <Lock className="h-3.5 w-3.5 text-slate-400" />}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {toLocalDigits(r.member_count, numeralFormat)}
                    </span>
                    <span className="font-mono">
                      {toLocalDigits(r.permissions.length, numeralFormat)} {lang === 'bn' ? 'অনুমতি' : 'perms'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </SectionCard>

        {/* Permission Matrix */}
        <SectionCard
          title={
            selectedRole
              ? `${lang === 'bn' ? selectedRole.name_bn : selectedRole.name_en} — ${lang === 'bn' ? 'অনুমতি ম্যাট্রিক্স' : 'Permission Matrix'}`
              : lang === 'bn'
                ? 'অনুমতি ম্যাট্রিক্স'
                : 'Permission Matrix'
          }
          subtitle={
            selectedRole
              ? lang === 'bn'
                ? selectedRole.description_bn
                : selectedRole.description_en
              : undefined
          }
          action={
            selectedRole && (
              <div className="flex flex-wrap items-center gap-2">
                <SecondaryButton
                  type="button"
                  onClick={() => {
                    setNewNameBn(`${selectedRole.name_bn} (কপি)`);
                    setNewNameEn(`${selectedRole.name_en} Copy`);
                    setNewDescBn(selectedRole.description_bn);
                    setNewDescEn(selectedRole.description_en);
                    setNewSeedPerms(Array.from(draftPerms));
                    setCreateOpen(true);
                  }}
                  className="py-1.5 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'কপি করুন' : 'Duplicate'}</span>
                </SecondaryButton>
                {!selectedRole.is_system_role && selectedRole.member_count === 0 && (
                  <SecondaryButton
                    type="button"
                    onClick={() => void handleDeleteRole(selectedRole)}
                    className="py-1.5 text-xs text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{lang === 'bn' ? 'মুছুন' : 'Delete'}</span>
                  </SecondaryButton>
                )}
                {selectedRole.code !== 'SUPER_ADMIN' && (
                  <PrimaryButton
                    type="button"
                    disabled={!dirty || saving}
                    onClick={() => void handleSavePermissions()}
                    className="py-1.5 text-xs"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>
                      {saving
                        ? lang === 'bn'
                          ? 'সংরক্ষণ হচ্ছে...'
                          : 'Saving...'
                        : lang === 'bn'
                          ? 'ম্যাট্রিক্স সংরক্ষণ'
                          : 'Save Matrix'}
                    </span>
                  </PrimaryButton>
                )}
              </div>
            )
          }
        >
          {dirty && (
            <div className="mb-4">
              <AlertBanner
                variant="info"
                message={
                  lang === 'bn'
                    ? 'আপনার অসংরক্ষিত পরিবর্তন আছে। সংরক্ষণ করতে "ম্যাট্রিক্স সংরক্ষণ" বাটনে ক্লিক করুন।'
                    : 'You have unsaved permission changes.'
                }
              />
            </div>
          )}

          <div className="relative mb-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={permQuery}
              onChange={(e) => setPermQuery(e.target.value)}
              placeholder={lang === 'bn' ? 'অনুমতি বা মডিউল খুঁজুন...' : 'Search permission or module...'}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="space-y-4">
            {groupedPermissions.map(([moduleKey, items]) => {
              const allChecked = items.every((p) => draftPerms.has(p.key));
              const mLabel = MODULE_LABELS[moduleKey];
              return (
                <div
                  key={moduleKey}
                  className="rounded-xl border border-slate-200 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {mLabel ? (lang === 'bn' ? mLabel.bn : mLabel.en) : moduleKey}
                    </span>
                    {selectedRole?.code !== 'SUPER_ADMIN' && (
                      <div className="flex gap-3 text-[11px] font-medium">
                        <button
                          type="button"
                          onClick={() => setModulePerms(items, !allChecked)}
                          className="text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
                        >
                          {allChecked
                            ? lang === 'bn'
                              ? 'সব বাদ দিন'
                              : 'Clear All'
                            : lang === 'bn'
                              ? 'সব নির্বাচন'
                              : 'Select All'}
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="grid gap-2 p-3 sm:grid-cols-2">
                    {items.map((p) => {
                      const checked = selectedRole?.code === 'SUPER_ADMIN' || draftPerms.has(p.key);
                      return (
                        <label
                          key={p.key}
                          className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors ${
                            checked
                              ? 'border-[#1FBBE8]/40 bg-[#1FBBE8]/5'
                              : 'border-slate-200 dark:border-slate-800'
                          } ${selectedRole?.code === 'SUPER_ADMIN' ? 'opacity-80' : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40'}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={selectedRole?.code === 'SUPER_ADMIN'}
                            onChange={() => togglePerm(p.key)}
                            className="mt-0.5 rounded border-slate-300 text-[#0A7B9C]"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                              {lang === 'bn' ? p.label_bn : p.label_en}
                              {p.is_sensitive === 1 && (
                                <span className="ml-1.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                                  ({lang === 'bn' ? 'সংবেদনশীল' : 'Sensitive'})
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                              {p.key}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>
      </div>

      {/* Create Role Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-base font-bold">{lang === 'bn' ? 'নতুন কাস্টম রোল তৈরি' : 'Create Custom Role'}</h3>
            <form onSubmit={handleCreateRole} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">{lang === 'bn' ? 'নাম (বাংলা) *' : 'Name (Bengali) *'}</label>
                <input
                  type="text"
                  required
                  value={newNameBn}
                  onChange={(e) => setNewNameBn(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{lang === 'bn' ? 'নাম (ইংরেজি) *' : 'Name (English) *'}</label>
                <input
                  type="text"
                  required
                  value={newNameEn}
                  onChange={(e) => setNewNameEn(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{lang === 'bn' ? 'বিবরণ (বাংলা)' : 'Description (Bengali)'}</label>
                <input
                  type="text"
                  value={newDescBn}
                  onChange={(e) => setNewDescBn(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <SecondaryButton type="button" onClick={() => setCreateOpen(false)}>
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </SecondaryButton>
                <PrimaryButton type="submit">{lang === 'bn' ? 'তৈরি করুন' : 'Create'}</PrimaryButton>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingRoleSwitch)}
        title={lang === 'bn' ? 'অসংরক্ষিত পরিবর্তন বাতিল করবেন?' : 'Discard unsaved changes?'}
        description={
          lang === 'bn'
            ? 'এই রোলের অনুমতি পরিবর্তনের তথ্য এখনো সংরক্ষণ করা হয়নি। অন্য রোলে গেলে পরিবর্তনগুলো বাতিল হবে।'
            : 'Your permission edits for this role have not been saved yet. Switching roles will discard them.'
        }
        confirmLabel={lang === 'bn' ? 'হ্যাঁ, বাতিল করুন' : 'Discard Changes'}
        cancelLabel={lang === 'bn' ? 'ফিরে যান' : 'Keep Editing'}
        onCancel={() => setPendingRoleSwitch(null)}
        onConfirm={() => {
          if (pendingRoleSwitch) applyRoleSelection(pendingRoleSwitch);
          setPendingRoleSwitch(null);
        }}
      />
    </div>
  );
};
