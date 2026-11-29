'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AdminAuthGuard } from '@/components/admin/AdminAuthGuard';
import { AdminShell } from '@/components/admin/AdminShell';
import { useArchive } from '@/context/ArchiveContext';
import {
  UserPlus,
  Users,
  ShieldCheck,
  PenTool,
  KeyRound,
  Trash2,
  Power,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';

interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: 'super_admin' | 'editor';
  is_active: boolean;
  created_at: string;
}

export default function AdminUsersPage() {
  const { curator } = useArchive();
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add User Form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'editor' | 'super_admin'>('editor');
  const [creating, setCreating] = useState(false);

  // Action states
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<AdminUserItem | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminUserItem | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || 'نەتوانرا لیستی بەکارهێنەران بهێنرێت.');
        setUsers([]);
      } else {
        setUsers(Array.isArray(data.users) ? data.users : []);
      }
    } catch {
      setError('پەیوەندی بە سێرڤەرەوە سەرکەوتوو نەبوو.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (curator?.role === 'super_admin') {
      fetchUsers();
    } else {
      setLoading(false);
    }
  }, [curator?.role, fetchUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!name.trim() || !email.trim() || !password) {
      setError('تکایە هەموو خانەکان پڕبکەرەوە.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || 'زیادکردنی بەکارهێنەر سەرکەوتوو نەبوو.');
      } else {
        setUsers((prev) => [data.user, ...prev]);
        setName('');
        setEmail('');
        setPassword('');
        setRole('editor');
        setNotice('بەکارهێنەر بە سەرکەوتوویی زیادکرا.');
      }
    } catch {
      setError('هەڵەیەک لە پەیوەندی تۆڕ ڕوویدا.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (user: AdminUserItem) => {
    setBusyId(user.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !user.is_active }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || 'گۆڕینی دۆخ سەرکەوتوو نەبوو.');
      } else {
        setUsers((prev) => prev.map((u) => (u.id === user.id ? data.user : u)));
        setNotice(
          data.user.is_active
            ? `هەژماری ${user.name} چالاک کرایەوە.`
            : `هەژماری ${user.name} ڕاگیرا.`,
        );
      }
    } catch {
      setError('هەڵەیەک ڕوویدا.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setBusyId(resetTarget.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${resetTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: newPassword }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || 'گۆڕینی وشەی نهێنی سەرکەوتوو نەبوو.');
      } else {
        setNotice(`وشەی نهێنی بۆ ${resetTarget.name} نوێکرایەوە.`);
        setResetTarget(null);
        setNewPassword('');
      }
    } catch {
      setError('هەڵەیەک ڕوویدا.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || 'سڕینەوەی بەکارهێنەر سەرکەوتوو نەبوو.');
      } else {
        setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
        setNotice(`بەکارهێنەر ${deleteTarget.name} سڕایەوە.`);
        setDeleteTarget(null);
      }
    } catch {
      setError('هەڵەیەک ڕوویدا.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminAuthGuard>
      <AdminShell
        activeSection="users"
        title="بەڕێوەبردنی بەکارهێنەران"
        subtitle="زیادکردن و کۆنترۆڵکردنی ئەدمین و داخلکەرانی بەرهەم"
      >
        {curator?.role !== 'super_admin' ? (
          <div className="rounded-3xl bg-white/75 dark:bg-obsidian-surface/65 border border-rose-300 dark:border-rose-500/30 p-8 text-center backdrop-blur-xl">
            <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              دەسەڵات سنووردارە
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              تەنها ئەدمینی سەرەکی دەتوانێت بەکارهێنەران بەڕێوەببات.
            </p>
          </div>
        ) : (
          <div className="space-y-6" dir="rtl">
            {/* Alerts */}
            {error && (
              <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {notice && (
              <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            {/* Add User Glassmorphic Card */}
            <section className="rounded-3xl bg-white/75 dark:bg-obsidian-surface/65 border border-slate-200/80 dark:border-white/10 p-5 sm:p-6 backdrop-blur-xl shadow-sm">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/10 dark:bg-gold/15 border border-indigo-500/25 dark:border-gold/30 flex items-center justify-center text-indigo-600 dark:text-gold">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    زیادکردنی بەکارهێنەری نوێ
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    هەژماری ئەدمینی سەرەکی یان داخلکەری بەرهەم دروست بکە
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    ناو
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="ناوی تەواو..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-black/50 border border-slate-200 dark:border-white/10 focus:border-indigo-500 dark:focus:border-gold focus:outline-none text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    ئیمەیڵ
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="user@chamchamal.art"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-black/50 border border-slate-200 dark:border-white/10 focus:border-indigo-500 dark:focus:border-gold focus:outline-none text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    وشەی نهێنی
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="لانیکەم ٦ پیت..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-black/50 border border-slate-200 dark:border-white/10 focus:border-indigo-500 dark:focus:border-gold focus:outline-none text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    دەسەڵات
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value === 'super_admin' ? 'super_admin' : 'editor')}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-black/50 border border-slate-200 dark:border-white/10 focus:border-indigo-500 dark:focus:border-gold focus:outline-none text-xs text-slate-900 dark:text-white"
                  >
                    <option value="editor">داخلکەری بەرهەم (Editor)</option>
                    <option value="super_admin">ئەدمینی سەرەکی (Super Admin)</option>
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-4 flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 dark:bg-gradient-to-r dark:from-gold dark:to-gold-light text-white dark:text-obsidian font-bold text-xs shadow-md hover:opacity-95 transition-all flex items-center gap-2 disabled:opacity-60"
                  >
                    {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                    <span>زیادکردنی بەکارهێنەر</span>
                  </button>
                </div>
              </form>
            </section>

            {/* Users List Glassmorphic Card */}
            <section className="rounded-3xl bg-white/75 dark:bg-obsidian-surface/65 border border-slate-200/80 dark:border-white/10 p-5 sm:p-6 backdrop-blur-xl shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/10 dark:bg-gold/15 border border-indigo-500/25 dark:border-gold/30 flex items-center justify-center text-indigo-600 dark:text-gold">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      لیستی بەکارهێنەران ({users.length})
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      هەموو ئەو ئەکاونتانەی دەسەڵاتی چوونەژوورەوەیان هەیە
                    </p>
                  </div>
                </div>
              </div>

              {loading ? (
                <div className="py-12 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-500 dark:text-gold" />
                </div>
              ) : users.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  هیچ بەکارهێنەرێکی زیادە تۆمار نەکراوە. ئەدمینی سەرەکی لە ڕێگەی env چالاکە.
                </div>
              ) : (
                <div className="space-y-3">
                  {users.map((user) => {
                    const isBusy = busyId === user.id;
                    return (
                      <div
                        key={user.id}
                        className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50/80 dark:bg-black/40 border border-slate-200/70 dark:border-white/10"
                      >
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 dark:text-white">
                              {user.name}
                            </span>

                            {/* Role Badge */}
                            {user.role === 'super_admin' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-gold border border-amber-500/30 dark:border-gold/30">
                                <ShieldCheck className="w-3 h-3" />
                                ئەدمینی سەرەکی
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25">
                                <PenTool className="w-3 h-3" />
                                داخلکەری بەرهەم
                              </span>
                            )}

                            {/* Status Badge */}
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                user.is_active
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                              }`}
                            >
                              {user.is_active ? 'چالاک' : 'ڕاگیراو'}
                            </span>
                          </div>

                          <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {user.email}
                          </span>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleActive(user)}
                            className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-slate-200/70 dark:bg-white/10 hover:bg-slate-300/70 dark:hover:bg-white/15 text-slate-800 dark:text-slate-200 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{user.is_active ? 'ڕاگرتن' : 'چالاککردن'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setResetTarget(user);
                              setNewPassword('');
                            }}
                            className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-indigo-500/10 dark:bg-gold/15 hover:bg-indigo-500/20 dark:hover:bg-gold/25 text-indigo-700 dark:text-gold transition-colors flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>گۆڕینی وشەی نهێنی</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(user)}
                            className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>سڕینەوە</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Reset Password Modal */}
        {resetTarget && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl bg-white dark:bg-obsidian-surface border border-slate-200 dark:border-gold/30 shadow-2xl overflow-hidden" dir="rtl">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-white/10">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  گۆڕینی وشەی نهێنی: {resetTarget.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleResetPassword} className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    وشەی نهێنی نوێ
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="لانیکەم ٦ پیت..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-black/50 border border-slate-200 dark:border-white/10 focus:border-indigo-500 dark:focus:border-gold focus:outline-none text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200"
                  >
                    پاشگەزبوونەوە
                  </button>
                  <button
                    type="submit"
                    disabled={busyId === resetTarget.id}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 dark:bg-gold text-white dark:text-obsidian flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {busyId === resetTarget.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>پاشەکەوتکردن</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteTarget && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl bg-white dark:bg-obsidian-surface border border-slate-200 dark:border-rose-500/30 shadow-2xl overflow-hidden" dir="rtl">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-white/10">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  دڵنیاکردنەوەی سڕینەوە
                </h3>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  ئایا دڵنیایت لە سڕینەوەی بەکارهێنەر <strong>{deleteTarget.name}</strong> ({deleteTarget.email})؟ ئەم کردارە ناگەڕێتەوە.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(null)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200"
                  >
                    پاشگەزبوونەوە
                  </button>
                  <button
                    type="button"
                    disabled={busyId === deleteTarget.id}
                    onClick={handleDeleteUser}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {busyId === deleteTarget.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>سڕینەوە</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </AdminShell>
    </AdminAuthGuard>
  );
}
