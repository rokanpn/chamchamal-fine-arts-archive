'use client';

import React, { useState } from 'react';
import { useArchive } from '@/context/ArchiveContext';
import { useLanguage } from '@/context/LanguageContext';
import { ShieldCheck, Key, Mail, AlertCircle, Loader2 } from 'lucide-react';

export function AdminAuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, login, isHydrated } = useArchive();
  const { locale } = useLanguage();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError(
        locale === 'ckb'
          ? 'تکایە ئیمەیڵ و وشەی نهێنی بنووسە.'
          : 'Please enter both email and password.',
      );
      return;
    }

    setIsSubmitting(true);
    setError(null);
    const res = await login(email.trim(), password);
    setIsSubmitting(false);

    if (!res.ok) {
      setError(
        res.error ||
          (locale === 'ckb' ? 'ئیمەیڵ یان وشەی نهێنی هەڵەیە.' : 'Invalid email or password.'),
      );
    } else {
      setPassword('');
    }
  };

  if (!isHydrated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-gold/30 border-t-gold animate-spin" />
      </div>
    );
  }

  // Not Authenticated: Render Curatorial Security Terminal
  if (!isAuthenticated) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-4">
        <div className="relative w-full max-w-md rounded-3xl bg-obsidian-surface/90 border border-gold/40 p-8 sm:p-10 shadow-art-card backdrop-blur-2xl flex flex-col items-center text-center">
          {/* Top Specular Line */}
          <div className="absolute inset-x-8 top-0 h-[1px] bg-gradient-to-r from-transparent via-gold/40 to-transparent pointer-events-none" />

          {/* Archival Shield Monogram */}
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-gold/20 via-obsidian-elevated to-black border border-gold/50 flex items-center justify-center text-gold shadow-gold-glow mb-4">
            <ShieldCheck className="w-8 h-8" />
          </div>

          <span className="text-[10px] tracking-widest uppercase font-serif text-gold">
            CHAMCHAMAL FINE ARTS INSTITUTE
          </span>

          <h1 className="text-2xl font-bold text-parchment-pure mt-1">
            {locale === 'ckb'
              ? 'دەروازەی کارگێڕی مۆزەخانە'
              : locale === 'ar'
              ? 'بوابة أمين المتحف والأرشيف'
              : 'Curatorial Access Gateway'}
          </h1>

          <p className="text-xs text-museum-secondary mt-2 mb-6">
            {locale === 'ckb'
              ? 'تەنها سەرپەرشتیاران و دەستەی مۆزەخانە دەتوانن بەرهەمی نوێ و کۆدی QR زیاد بکەن.'
              : locale === 'ar'
              ? 'مخصص حصرياً للمشرفين وأمناء الأرشيف لإدراج الأعمال وتوليد اللوحات الإرشادية.'
              : 'Authorized entry for archival cataloging, 3D asset ingestion, and physical plaque printing.'}
          </p>

          {/* Form */}
          <form onSubmit={handleLoginSubmit} className="w-full flex flex-col gap-3">
            <div className="relative">
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder={
                  locale === 'ckb'
                    ? 'ئیمەیڵی سەرپەرشتیار...'
                    : locale === 'ar'
                    ? 'البريد الإلكتروني للمشرف...'
                    : 'Admin Email...'
                }
                className="w-full ps-10 pe-4 py-3 rounded-2xl bg-black/60 border border-museum-border focus:border-gold focus:outline-none text-parchment text-sm placeholder:text-museum-caption"
              />
              <Mail className="w-4 h-4 text-museum-secondary absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            </div>

            <div className="relative">
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                placeholder={
                  locale === 'ckb'
                    ? 'وشەی نهێنی...'
                    : locale === 'ar'
                    ? 'كلمة المرور...'
                    : 'Password...'
                }
                className="w-full ps-10 pe-4 py-3 rounded-2xl bg-black/60 border border-museum-border focus:border-gold focus:outline-none text-parchment text-sm placeholder:text-museum-caption"
              />
              <Key className="w-4 h-4 text-museum-secondary absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            </div>

            {error && (
              <span className="text-[11px] text-red-400 flex items-center justify-center gap-1.5 py-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{error}</span>
              </span>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-gold via-gold-light to-gold text-obsidian font-bold text-xs shadow-gold-glow hover:shadow-gold-glow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {locale === 'ckb'
                  ? 'چوونەژوورەوەی پارێزراو'
                  : locale === 'ar'
                  ? 'تسجيل الدخول الآمن'
                  : 'Authenticate & Unlock'}
              </span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Authenticated State: AdminShell provides the clean sidebar and mobile header
  return <div className="w-full min-h-[80vh] pb-10 safe-bottom">{children}</div>;
}
