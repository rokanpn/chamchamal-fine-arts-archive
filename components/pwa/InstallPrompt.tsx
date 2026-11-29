'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '@/context/LanguageContext';
import { DownloadCloud, Share, PlusSquare, X, Smartphone } from 'lucide-react';

export function InstallPrompt() {
  const { locale } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check if already installed in standalone PWA mode
    const isStandaloneMode =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    setIsStandalone(isStandaloneMode);
    if (isStandaloneMode) return;

    // Check if dismissed in this session
    try {
      if (sessionStorage.getItem('chamchamal_pwa_prompt_dismissed') === 'true') {
        return;
      }
    } catch {
      // ignore storage errors
    }

    let pendingTimer: ReturnType<typeof setTimeout> | null = null;
    let shouldShowWhenReady = false;

    const isSplashCurrentlyActive = () =>
      document.documentElement.dataset.splashActive === 'true';

    const openWhenSplashDone = (delayMs = 800) => {
      if (isSplashCurrentlyActive()) {
        shouldShowWhenReady = true;
        return;
      }
      if (pendingTimer) clearTimeout(pendingTimer);
      pendingTimer = setTimeout(() => setShowPrompt(true), delayMs);
    };

    const onSplashComplete = () => {
      if (shouldShowWhenReady) {
        shouldShowWhenReady = false;
        openWhenSplashDone(500);
      }
    };

    window.addEventListener('chamchamal:splash-complete', onSplashComplete);

    // Detect iOS / iPadOS Safari
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isAppleDevice =
      /iphone|ipad|ipod/.test(userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /safari/.test(userAgent) && !/crios|fxios|edgios|chrome/.test(userAgent);

    if (isAppleDevice && isSafari) {
      setIsIOS(true);
      openWhenSplashDone(1200);
    }

    // Android / Desktop Chrome PWA prompt handler
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      openWhenSplashDone(800);
    };

    const handleAppInstalled = () => {
      setShowPrompt(false);
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    // Safety check in case splash completed right before listener attached
    const splashPoll = setInterval(() => {
      if (shouldShowWhenReady && !isSplashCurrentlyActive()) {
        shouldShowWhenReady = false;
        clearInterval(splashPoll);
        openWhenSplashDone(500);
      }
    }, 400);

    return () => {
      if (pendingTimer) clearTimeout(pendingTimer);
      clearInterval(splashPoll);
      window.removeEventListener('chamchamal:splash-complete', onSplashComplete);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setShowPrompt(false);
      }
    } catch {
      // ignore
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    try {
      sessionStorage.setItem('chamchamal_pwa_prompt_dismissed', 'true');
    } catch {
      // ignore
    }
  };

  if (isStandalone || !showPrompt || (!isIOS && !deferredPrompt)) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 40, scale: 0.96 }}
        transition={{ type: 'spring', damping: 25, stiffness: 350 }}
        dir="rtl"
        className="fixed bottom-24 md:bottom-6 inset-x-4 max-w-md mx-auto z-[9995] print:hidden"
      >
        <div className="relative rounded-3xl bg-white/95 md:bg-white/80 dark:bg-[#11162E]/95 md:dark:bg-[#11162E]/88 border border-cyan-400/45 dark:border-cyan-400/35 p-5 shadow-[0_14px_40px_rgba(6,182,212,0.22)] md:backdrop-blur-2xl flex flex-col gap-3 overflow-hidden">
          {/* Close Dismiss Button */}
          <button
            type="button"
            onClick={handleDismiss}
            className="absolute top-3 end-3 p-1.5 rounded-full text-slate-500 dark:text-cyan-200/75 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors active:scale-95 cursor-pointer"
            aria-label="Dismiss banner"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-500/25 via-sky-500/20 to-indigo-400/20 border border-cyan-400/45 flex items-center justify-center text-cyan-600 dark:text-cyan-300 shadow-sm shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>

            <div className="flex flex-col text-start pe-6">
              <span className="text-[10px] text-cyan-600 dark:text-cyan-300 uppercase tracking-wider font-mono">
                PROGRESSIVE WEB APP (PWA)
              </span>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-parchment-pure">
                {locale === 'ckb'
                  ? 'دایبەزێنە سەر شاشەی مۆبایلەکەت'
                  : locale === 'ar'
                  ? 'تثبيت تطبيق معهد جمجمال'
                  : 'Install Museum PWA'}
              </h4>
            </div>
          </div>

          <p className="text-[11px] text-slate-600 dark:text-indigo-100/75 leading-relaxed">
            {locale === 'ckb'
              ? 'بۆ ئەزموونێکی خێراتر، بینینی مۆدێلە سێ ڕەهەندییەکان و گەڕان لەناو هۆڵەکان بەبێ ئینتەرنێت.'
              : 'Add to your home screen for instantaneous offline loading and 3D exhibition viewing.'}
          </p>

          {/* Action / iOS Guide */}
          {isIOS ? (
            <div className="flex flex-col gap-2 p-3 rounded-2xl bg-cyan-500/10 dark:bg-white/5 border border-cyan-400/25 text-[11px] text-slate-700 dark:text-cyan-100/90">
              <div className="flex items-center gap-2">
                <Share className="w-4 h-4 text-cyan-600 dark:text-cyan-300 shrink-0" />
                <span>
                  {locale === 'ckb'
                    ? '١. کلیک لە دوگمەی Share بکە لە خوارەوەی Safari.'
                    : '1. Tap the Share button at the bottom of Safari.'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <PlusSquare className="w-4 h-4 text-cyan-600 dark:text-cyan-300 shrink-0" />
                <span>
                  {locale === 'ckb'
                    ? '٢. پاشان "Add to Home Screen" هەڵبژێرە.'
                    : '2. Select "Add to Home Screen".'}
                </span>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleInstallClick}
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-cyan-500 via-sky-500 to-indigo-500 text-white font-bold text-xs shadow-[0_6px_20px_rgba(6,182,212,0.35)] transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
            >
              <DownloadCloud className="w-4 h-4" />
              <span>
                {locale === 'ckb'
                  ? 'دایبەزێنە سەر شاشەی مۆبایلەکەت'
                  : 'Install App to Device'}
              </span>
            </button>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
