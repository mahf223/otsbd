import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  KeyRound,
  Lock,
  Plus,
  Search,
  Unlock,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import {
  AlertBanner,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
} from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { formatDateTime, toLocalDigits } from '../../i18n/translations';
import { ClientApiError } from '../../lib/api';
import {
  phase6Api,
  type AuthUser,
  type RoleItem,
} from '../../lib/phase6-api';
import type { Language, NumeralFormat } from '../../types/app';

export const UserManagementModule: React.FC<{
  lang: Language;
  numeralFormat: NumeralFormat;
}> = ({ lang, numeralFormat }) => {
  const { user: currentUser, requestReauth } = useAuth();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Create/Edit modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);
  const [formFullName, setFormFullName] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formRoleId, setFormRoleId] = useState<number>(0);
  const [formPassword, setFormPassword] = useState('');
  const [formMustChange, setFormMustChange] = useState(true);
  const [saving, setSaving] = useState(false);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<AuthUser | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');

  // Detail/history drawer
  const [detailTarget, setDetailTarget] = useState<{
    user: AuthUser;
    recent_activity: Array<{
      id: number;
      module: string;
      action: string;
      reference_no: string;
      result: string;
      summary_bn: string;
      summary_en: string;
      created_at: string;
    }>;
    login_history: Array<{
      id: number;
      action: string;
      result: string;
      summary_bn: string;
      summary_en: string;
      created_at: string;
    }>;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, rRes] = await Promise.all([
        phase6Api.listUsers({
          q: q.trim() || undefined,
          status: statusFilter || undefined,
          role_id: roleFilter ? Number(roleFilter) : undefined,
          page,
          limit: 15,
        }),
        phase6Api.listRoles(),
      ]);
      setUsers(uRes.items);
      setTotal(uRes.pagination.total);
      setRoles(rRes);
      if (rRes.length > 0 && formRoleId === 0) {
        setFormRoleId(rRes[0].id);
      }
    } catch (err) {
      const text = err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Failed to load users';
      setMessage({ type: 'error', text });
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, roleFilter, page, lang, formRoleId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingUser(null);
    setFormFullName('');
    setFormUsername('');
    setFormPhone('');
    setFormRoleId(roles.find((r) => r.code === 'CASHIER')?.id ?? roles[0]?.id ?? 0);
    setFormPassword('');
    setFormMustChange(true);
    setEditorOpen(true);
  };

  const openEdit = (u: AuthUser) => {
    setEditingUser(u);
    setFormFullName(u.full_name);
    setFormUsername(u.username);
    setFormPhone(u.phone);
    setFormRoleId(u.role_id);
    setFormPassword('');
    setFormMustChange(u.must_change_password);
    setEditorOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setSaving(true);
    try {
      if (editingUser) {
        await phase6Api.updateUser(editingUser.id, {
          full_name: formFullName.trim(),
          phone: formPhone.trim(),
          role_id: formRoleId,
          must_change_password: formMustChange,
        });
        setMessage({
          type: 'success',
          text: lang === 'bn' ? 'ব্যবহারকারীর তথ্য হালনাগাদ হয়েছে।' : 'User updated successfully.',
        });
      } else {
        await phase6Api.createUser({
          full_name: formFullName.trim(),
          username: formUsername.trim().toLowerCase(),
          phone: formPhone.trim(),
          role_id: formRoleId,
          password: formPassword,
          must_change_password: formMustChange,
        });
        setMessage({
          type: 'success',
          text: lang === 'bn' ? 'নতুন ব্যবহারকারী তৈরি হয়েছে।' : 'User created successfully.',
        });
      }
      setEditorOpen(false);
      await loadData();
    } catch (err) {
      const text = err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Save failed';
      setMessage({ type: 'error', text });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (u: AuthUser) => {
    const nextStatus = u.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await phase6Api.updateUser(u.id, { status: nextStatus });
      setMessage({
        type: 'success',
        text:
          lang === 'bn'
            ? nextStatus === 'ACTIVE'
              ? 'ব্যবহারকারী সক্রিয় করা হয়েছে।'
              : 'ব্যবহারকারী নিষ্ক্রিয় করা হয়েছে।'
            : `User marked ${nextStatus}.`,
      });
      await loadData();
    } catch (err) {
      const text = err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Failed to update status';
      setMessage({ type: 'error', text });
    }
  };

  const handleUnlock = async (u: AuthUser) => {
    try {
      await phase6Api.unlockUser(u.id);
      setMessage({
        type: 'success',
        text: lang === 'bn' ? 'অ্যাকাউন্ট আনলক করা হয়েছে।' : 'Account unlocked.',
      });
      await loadData();
    } catch (err) {
      const text = err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Unlock failed';
      setMessage({ type: 'error', text });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || !resetPasswordVal) return;
    try {
      await phase6Api.resetUserPassword(resetTarget.id, resetPasswordVal);
      setMessage({
        type: 'success',
        text:
          lang === 'bn'
            ? 'পাসওয়ার্ড রিসেট হয়েছে। পরবর্তী লগইনে পরিবর্তন বাধ্যতামূলক।'
            : 'Password reset. User must change password on next login.',
      });
      setResetTarget(null);
      setResetPasswordVal('');
      await loadData();
    } catch (err) {
      if (err instanceof ClientApiError && err.payload.code === 'REAUTH_REQUIRED') {
        const ok = await requestReauth();
        if (ok) {
          await handleResetPassword(e);
        }
        return;
      }
      const text = err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Reset failed';
      setMessage({ type: 'error', text });
    }
  };

  const handleOpenDetail = async (id: number) => {
    try {
      const data = await phase6Api.getUserDetail(id);
      setDetailTarget(data);
    } catch (err) {
      const text = err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Failed to load detail';
      setMessage({ type: 'error', text });
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / 15));

  return (
    <div className="space-y-6">
      {message && <AlertBanner variant={message.type} message={message.text} />}

      <SectionCard
        title={lang === 'bn' ? 'ব্যবহারকারী ব্যবস্থাপনা' : 'User Management'}
        subtitle={
          lang === 'bn'
            ? `মোট ${toLocalDigits(total, numeralFormat)} জন ব্যবহারকারী · লেনদেন ইতিহাস সংরক্ষণের জন্য ব্যবহারকারী মুছে ফেলার বদলে নিষ্ক্রিয় করুন`
            : `${total} local user(s) · Deactivate users instead of deleting to preserve historical audit trails`
        }
        action={
          <PrimaryButton type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            <span>{lang === 'bn' ? 'নতুন ব্যবহারকারী' : 'Add User'}</span>
          </PrimaryButton>
        }
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder={lang === 'bn' ? 'নাম, ইউজারনেম বা ফোন খুঁজুন...' : 'Search name, username, or phone...'}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="">{lang === 'bn' ? 'সকল রোল' : 'All Roles'}</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {lang === 'bn' ? r.name_bn : r.name_en}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="">{lang === 'bn' ? 'সকল অবস্থা' : 'All Status'}</option>
            <option value="ACTIVE">{lang === 'bn' ? 'সক্রিয়' : 'Active'}</option>
            <option value="INACTIVE">{lang === 'bn' ? 'নিষ্ক্রিয়' : 'Inactive'}</option>
            <option value="LOCKED">{lang === 'bn' ? 'লক করা' : 'Locked'}</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <tr>
                <th className="py-2.5 pr-4">{lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}</th>
                <th className="py-2.5 pr-4">{lang === 'bn' ? 'ব্যবহারকারীর নাম' : 'Username'}</th>
                <th className="py-2.5 pr-4">{lang === 'bn' ? 'রোল' : 'Role'}</th>
                <th className="py-2.5 pr-4">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                <th className="py-2.5 pr-4">{lang === 'bn' ? 'সর্বশেষ লগইন' : 'Last Login'}</th>
                <th className="py-2.5 text-right">{lang === 'bn' ? 'কার্যক্রম' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                    {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading...'}
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                    {lang === 'bn' ? 'কোনো ব্যবহারকারী পাওয়া যায়নি।' : 'No users found.'}
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                      <div>{u.full_name}</div>
                      {u.phone && <div className="text-xs text-slate-500">{u.phone}</div>}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {u.username}
                      {currentUser?.id === u.id && (
                        <span className="ml-1.5 text-[10px] font-sans text-[#0A7B9C] dark:text-[#1FBBE8]">
                          ({lang === 'bn' ? 'আপনি' : 'You'})
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-700 dark:text-slate-300">
                      {lang === 'bn' ? u.role_name_bn : u.role_name_en}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          u.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : u.status === 'LOCKED'
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {u.status === 'ACTIVE' && <CheckCircle2 className="h-3 w-3" />}
                        {u.status === 'LOCKED' && <Lock className="h-3 w-3" />}
                        {u.status === 'INACTIVE' && <UserX className="h-3 w-3" />}
                        <span>
                          {lang === 'bn'
                            ? u.status === 'ACTIVE'
                              ? 'সক্রিয়'
                              : u.status === 'LOCKED'
                                ? 'লক করা'
                                : 'নিষ্ক্রিয়'
                            : u.status}
                        </span>
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-500">
                      {formatDateTime(u.last_login_at, lang, numeralFormat)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleOpenDetail(u.id)}
                          title={lang === 'bn' ? 'ইতিহাস দেখুন' : 'View History'}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {lang === 'bn' ? 'সম্পাদনা' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(u);
                            setResetPasswordVal('');
                          }}
                          title={lang === 'bn' ? 'পাসওয়ার্ড রিসেট' : 'Reset Password'}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                        </button>
                        {u.status === 'LOCKED' ? (
                          <button
                            type="button"
                            onClick={() => void handleUnlock(u)}
                            title={lang === 'bn' ? 'আনলক করুন' : 'Unlock Account'}
                            className="rounded-lg border border-amber-300 bg-amber-50 p-1.5 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300 cursor-pointer"
                          >
                            <Unlock className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(u)}
                            title={u.status === 'ACTIVE' ? (lang === 'bn' ? 'নিষ্ক্রিয় করুন' : 'Deactivate') : lang === 'bn' ? 'সক্রিয় করুন' : 'Activate'}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            {u.status === 'ACTIVE' ? (
                              <UserX className="h-3.5 w-3.5" />
                            ) : (
                              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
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

      {/* Create/Edit User Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingUser
                  ? lang === 'bn'
                    ? 'ব্যবহারকারী সম্পাদনা'
                    : 'Edit User'
                  : lang === 'bn'
                    ? 'নতুন ব্যবহারকারী তৈরি'
                    : 'Create User'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">{lang === 'bn' ? 'পূর্ণ নাম *' : 'Full Name *'}</label>
                <input
                  type="text"
                  required
                  value={formFullName}
                  onChange={(e) => setFormFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              {!editingUser && (
                <div>
                  <label className="mb-1 block text-xs font-semibold">{lang === 'bn' ? 'ব্যবহারকারীর নাম *' : 'Username *'}</label>
                  <input
                    type="text"
                    required
                    value={formUsername}
                    onChange={(e) => setFormUsername(e.target.value)}
                    placeholder="e.g. cashier1"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold">{lang === 'bn' ? 'ফোন নম্বর' : 'Phone'}</label>
                <input
                  type="text"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{lang === 'bn' ? 'রোল *' : 'Role *'}</label>
                <select
                  value={formRoleId}
                  onChange={(e) => setFormRoleId(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {roles.filter((r) => r.is_active || r.id === editingUser?.role_id).map((r) => (
                    <option key={r.id} value={r.id}>
                      {lang === 'bn' ? `${r.name_bn} (${r.code})` : `${r.name_en} (${r.code})`}
                    </option>
                  ))}
                </select>
              </div>
              {!editingUser && (
                <div>
                  <label className="mb-1 block text-xs font-semibold">{lang === 'bn' ? 'প্রাথমিক পাসওয়ার্ড *' : 'Initial Password *'}</label>
                  <input
                    type="password"
                    required
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              )}
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={formMustChange}
                  onChange={(e) => setFormMustChange(e.target.checked)}
                />
                <span>
                  {lang === 'bn'
                    ? 'পরবর্তী লগইনে পাসওয়ার্ড পরিবর্তন বাধ্যতামূলক'
                    : 'Require password change on next login'}
                </span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <SecondaryButton type="button" onClick={() => setEditorOpen(false)}>
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </SecondaryButton>
                <PrimaryButton type="submit" disabled={saving}>
                  {saving ? (lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save'}
                </PrimaryButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {lang === 'bn'
                ? `${resetTarget.username}-এর পাসওয়ার্ড রিসেট`
                : `Reset Password: ${resetTarget.username}`}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {lang === 'bn'
                ? 'রিসেট করলে ব্যবহারকারীর সব সক্রিয় সেশন বাতিল হবে।'
                : 'Resetting revokes all active sessions for this user.'}
            </p>
            <form onSubmit={handleResetPassword} className="mt-4 space-y-3">
              <input
                type="password"
                autoFocus
                required
                value={resetPasswordVal}
                onChange={(e) => setResetPasswordVal(e.target.value)}
                placeholder={lang === 'bn' ? 'নতুন অস্থায়ী পাসওয়ার্ড' : 'New temporary password'}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="flex justify-end gap-2">
                <SecondaryButton type="button" onClick={() => setResetTarget(null)}>
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </SecondaryButton>
                <PrimaryButton type="submit">{lang === 'bn' ? 'রিসেট করুন' : 'Reset'}</PrimaryButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User Detail / Activity Drawer */}
      {detailTarget && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/50">
          <div className="h-full w-full max-w-lg overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold">{detailTarget.user.full_name}</h3>
                <p className="text-xs text-slate-500">
                  {detailTarget.user.username} · {lang === 'bn' ? detailTarget.user.role_name_bn : detailTarget.user.role_name_en}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h4 className="mt-5 text-xs font-bold uppercase tracking-wide text-slate-500">
              {lang === 'bn' ? 'সাম্প্রতিক কার্যক্রম' : 'Recent Activity'}
            </h4>
            <div className="mt-2 space-y-2">
              {detailTarget.recent_activity.length === 0 ? (
                <p className="text-xs text-slate-500">{lang === 'bn' ? 'কোনো কার্যক্রম নেই।' : 'No recent activity.'}</p>
              ) : (
                detailTarget.recent_activity.map((a) => (
                  <div key={a.id} className="rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800">
                    <div className="font-medium text-slate-800 dark:text-slate-200">
                      {lang === 'bn' ? a.summary_bn : a.summary_en}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      {a.module} · {formatDateTime(a.created_at, lang, numeralFormat)}
                    </div>
                  </div>
                ))
              )}
            </div>

            <h4 className="mt-5 text-xs font-bold uppercase tracking-wide text-slate-500">
              {lang === 'bn' ? 'লগইন ও নিরাপত্তা ইতিহাস' : 'Login & Security History'}
            </h4>
            <div className="mt-2 space-y-2">
              {detailTarget.login_history.length === 0 ? (
                <p className="text-xs text-slate-500">{lang === 'bn' ? 'কোনো লগইন ইতিহাস নেই।' : 'No login events.'}</p>
              ) : (
                detailTarget.login_history.map((s) => (
                  <div key={s.id} className="rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold">{s.action}</span>
                      <span className="text-[11px] text-slate-500">{s.result}</span>
                    </div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-300">
                      {lang === 'bn' ? s.summary_bn : s.summary_en}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {formatDateTime(s.created_at, lang, numeralFormat)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
