'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '@/context/LanguageContext';
import { 
  DownloadCloud, 
  Share, 
  PlusSquare, 
  X, 
  Sparkles, 
  CheckCircle2, 
  Smartphone 
} from 'lucide-react';

export function InstallPrompt() {
  const { locale } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      // Check if already in standalone PWA mode
      const isStandaloneMode =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true;

      setIsStandalone(isStandaloneMode);

      // Check if dismissed recently
      const dismissed = sessionStorage.getItem('chamchamal_pwa_prompt_dismissed');
      if (isStandaloneMode || dismissed) return;

      // Defer showing prompt until after splash screen completes (if active)
      let splashReady =
        typeof document === 'undefined' ||
        document.documentElement.dataset.splashActive !== 'true';
      let pendingTimer: ReturnType<typeof setTimeout> | null = null;
      let shouldOpenWhenReady = false;

      const schedulePrompt = (delayMs: number) => {
        if (!splashReady) {
          shouldOpenWhenReady = true;
          return;
        }
        if (pendingTimer) clearTimeout(pendingTimer);
        pendingTimer = setTimeout(() => setShowPrompt(true), delayMs);
      };

      const onSplashComplete = () => {
        splashReady = true;
        if (shouldOpenWhenReady) {
          shouldOpenWhenReady = false;
          schedulePrompt(1200);
        }
      };

      window.addEventListener('chamchamal:splash-complete', onSplashComplete);

      // Detect iOS Safari
      const userAgent = window.navigator.userAgent.toLowerCase();
      const isAppleDevice = /iphone|ipad|ipod/.test(userAgent);
      const isSafari = /safari/.test(userAgent) && !/crios|chrome/.test(userAgent);

      if (isAppleDevice && isSafari) {
        setIsIOS(true);
        schedulePrompt(2500);
      }

      // Android / Desktop Chrome PWA prompt handler
      const handleBeforeInstallPrompt = (e: any) => {
        e.preventDefault();
        setDeferredPrompt(e);
        schedulePrompt(2000);
      };

      window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

      return () => {
        if (pendingTimer) clearTimeout(pendingTimer);
        window.removeEventListener('chamchamal:splash-complete', onSplashComplete);
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      };
    }
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setShowPrompt(false);
      }
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    sessionStorage.setItem('chamchamal_pwa_prompt_dismissed', 'true');
  };

  if (isStandalone || !showPrompt) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 50, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 50, scale: 0.95 }}
        transition={{ type: 'spring', damping: 25, stiffness: 350 }}
        className="fixed bottom-20 md:bottom-6 inset-x-4 max-w-md mx-auto z-50 print:hidden"
      >
        <div className="relative rounded-3xl bg-white/75 dark:bg-[#11162E]/85 border border-white/75 dark:border-indigo-300/25 p-5 shadow-glass-card-hover dark:shadow-glass-dark backdrop-blur-2xl flex flex-col gap-3 overflow-hidden">
          {/* Close Dismiss Button */}
          <button
            onClick={handleDismiss}
            className="absolute top-3 end-3 p-1.5 rounded-full text-slate-500 dark:text-indigo-200/70 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/10 transition-colors active:scale-95"
            aria-label="Dismiss banner"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500/25 via-violet-500/20 to-sky-400/25 border border-indigo-400/40 flex items-center justify-center text-indigo-600 dark:text-indigo-300 shadow-sm shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>

            <div className="flex flex-col text-start pe-6">
              <span className="text-[10px] text-indigo-600 dark:text-indigo-300 uppercase tracking-wider font-mono">
                PROGRESSIVE WEB APP (PWA)
              </span>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-parchment-pure">
                {locale === 'ckb'
                  ? 'ئەپەکە دابەزێنە سەر مۆبایلەکەت'
                  : locale === 'ar'
                  ? 'تثبيت تطبيق معهد جمجمال'
                  : 'Install Museum PWA'}
              </h4>
            </div>
          </div>

          <p className="text-[11px] text-slate-600 dark:text-indigo-100/70 leading-relaxed">
            {locale === 'ckb'
              ? 'بۆ ئەزموونێکی خێراتر، بینینی مۆدێلە سێ ڕەهەندییەکان و گەڕان لەناو هۆڵەکان بەبێ ئینتەرنێت.'
              : 'Add to your home screen for instantaneous offline loading and haptic 3D exhibition viewing.'}
          </p>

          {/* Action / iOS Guide */}
          {isIOS ? (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white/55 dark:bg-white/5 border border-white/60 dark:border-white/10 text-[11px] text-slate-700 dark:text-indigo-100/80">
              <Share className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
              <span>
                {locale === 'ckb'
                  ? 'کلیک لە دوگمەی Share بکە، پاشان "Add to Home Screen" هەڵبژێرە.'
                  : 'Tap Share below, then select "Add to Home Screen".'}
              </span>
            </div>
          ) : (
            <button
              onClick={handleInstallClick}
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 text-white font-bold text-xs shadow-indigo-glow hover:shadow-indigo-glow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <DownloadCloud className="w-4 h-4" />
              <span>
                {locale === 'ckb' ? 'دابەزاندنی یەک-کلیک (Install)' : 'Install App to Device'}
              </span>
            </button>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
