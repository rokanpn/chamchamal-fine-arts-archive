'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  DownloadCloud,
  Share,
  PlusSquare,
  X,
  Smartphone,
  Sparkles,
} from 'lucide-react';

const DISMISS_UNTIL_KEY = 'chamchamal_pwa_install_dismissed_until';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PWAInstallModal() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [isInstalling, setIsInstalling] = useState(false);

  const isDismissedRecently = useCallback((): boolean => {
    try {
      const raw = localStorage.getItem(DISMISS_UNTIL_KEY);
      if (!raw) return false;
      const until = Number(raw);
      return Number.isFinite(until) && Date.now() < until;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    setIsStandalone(standalone);
    if (standalone || isDismissedRecently()) return;

    const ua = window.navigator.userAgent.toLowerCase();
    const isAppleMobile =
      /iphone|ipad|ipod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios|chrome/.test(ua);
    const iosSafari = isAppleMobile && isSafari;

    if (iosSafari) {
      setIsIOS(true);
    }

    let pendingOpen = false;
    let promptCaptured: BeforeInstallPromptEvent | null = null;
    let openTimer: ReturnType<typeof setTimeout> | null = null;

    const canShowNow = () =>
      document.documentElement.dataset.splashActive !== 'true' &&
      !isDismissedRecently();

    const triggerOpen = (delayMs = 350) => {
      if (openTimer) clearTimeout(openTimer);
      openTimer = setTimeout(() => {
        if (!isDismissedRecently()) {
          setIsOpen(true);
        }
      }, delayMs);
    };

    // If iOS Safari and splash already finished or not active, schedule open
    if (iosSafari) {
      if (canShowNow()) {
        triggerOpen(500);
      } else {
        pendingOpen = true;
      }
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const bip = e as BeforeInstallPromptEvent;
      promptCaptured = bip;
      setDeferredPrompt(bip);

      if (canShowNow()) {
        triggerOpen(350);
      } else {
        pendingOpen = true;
      }
    };

    const handleSplashComplete = () => {
      if (isDismissedRecently()) return;
      if (pendingOpen || iosSafari || promptCaptured) {
        triggerOpen(300);
      }
    };

    const handleAppInstalled = () => {
      setIsOpen(false);
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('chamchamal:splash-complete', handleSplashComplete);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      if (openTimer) clearTimeout(openTimer);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('chamchamal:splash-complete', handleSplashComplete);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [isDismissedRecently]);

  const handleDismiss = () => {
    setIsOpen(false);
    try {
      localStorage.setItem(
        DISMISS_UNTIL_KEY,
        String(Date.now() + SEVEN_DAYS_MS),
      );
    } catch {
      // ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    setIsInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsOpen(false);
      }
    } catch {
      // ignore prompt errors
    } finally {
      setIsInstalling(false);
      setDeferredPrompt(null);
    }
  };

  if (isStandalone || (!isIOS && !deferredPrompt)) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[9990] flex items-end sm:items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm print:hidden"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 36, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className="relative w-full max-w-md rounded-3xl bg-gradient-to-br from-cyan-500/20 to-sky-600/20 bg-[#090d16]/90 border border-cyan-400/50 shadow-[0_0_40px_rgba(6,182,212,0.3)] md:backdrop-blur-xl p-6 text-white overflow-hidden"
          >
            {/* Top Cyan Specular Glow */}
            <div className="absolute inset-x-8 top-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-300/80 to-transparent pointer-events-none" />

            {/* Close (X) */}
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="دواتر"
              className="absolute top-4 end-4 p-1.5 rounded-full bg-white/10 hover:bg-cyan-400/20 border border-cyan-300/25 text-cyan-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* App Header */}
            <div className="flex items-center gap-3.5 pe-8">
              <div className="relative w-14 h-14 rounded-2xl bg-[#090d16] border border-cyan-400/50 shadow-[0_0_20px_rgba(6,182,212,0.35)] overflow-hidden shrink-0 flex items-center justify-center">
                <img
                  src="/icons/icon-192x192.png"
                  alt="ئەرشیفی پەیمانگەی هونەرە جوانەکان"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex flex-col text-start">
                <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-cyan-300">
                  <Sparkles className="w-3 h-3" />
                  ئەپڵیکەیشنی فەرمی مۆزەخانە
                </span>
                <h3
                  id="pwa-install-title"
                  className="text-base font-bold text-white leading-snug mt-0.5"
                >
                  دابەزاندنی ئەپی ئەرشیف
                </h3>
                <p className="text-[11px] text-cyan-100/75 mt-0.5">
                  ئەرشیفی پەیمانگەی هونەرە جوانەکانی چەمچەماڵ
                </p>
              </div>
            </div>

            {/* Body */}
            <p className="text-xs text-cyan-50/85 leading-relaxed mt-4">
              ئەپەکە بخەرە سەر شاشەی سەرەکی مۆبایلەکەت بۆ کردنەوەی خێراتر، ئەزموونی پێشانگای 3D بە شاشەی تەواو و گەڕان تەنانەت کاتێک ئینتەرنێت خاوە.
            </p>

            {/* Platform-Specific Action */}
            {isIOS ? (
              <div className="mt-4 space-y-2.5 rounded-2xl bg-cyan-950/50 border border-cyan-400/30 p-3.5">
                <div className="flex items-center gap-3 text-xs text-cyan-50">
                  <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-300/40 flex items-center justify-center text-cyan-300 shrink-0">
                    <Share className="w-4 h-4" />
                  </div>
                  <span className="leading-relaxed">
                    ١. کلیک لە دوگمەی <strong>Share (بەشکردن)</strong> لە خوارەوەی شاشە بکە.
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs text-cyan-50">
                  <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-300/40 flex items-center justify-center text-sky-300 shrink-0">
                    <PlusSquare className="w-4 h-4" />
                  </div>
                  <span className="leading-relaxed">
                    ٢. هەڵبژێرە <strong>Add to Home Screen (زیادکردن بۆ شاشەی سەرەکی)</strong>.
                  </span>
                </div>
              </div>
            ) : (
              <div className="mt-5">
                <button
                  type="button"
                  disabled={isInstalling}
                  onClick={handleInstallClick}
                  className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-cyan-500 text-slate-950 font-bold text-xs shadow-[0_0_24px_rgba(6,182,212,0.5)] hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <DownloadCloud className="w-4 h-4" />
                  <span>دابەزاندن بۆ سەر شاشە</span>
                </button>
              </div>
            )}

            {/* Footer Later Button */}
            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] text-cyan-200/70">
                <Smartphone className="w-3.5 h-3.5 text-cyan-300" />
                <span>قەبارەی سووک • کارکردنی خێرا</span>
              </div>
              <button
                type="button"
                onClick={handleDismiss}
                className="px-4 py-1.5 rounded-full text-xs font-semibold text-cyan-100/90 hover:text-white bg-white/10 hover:bg-white/15 border border-white/15 transition-colors cursor-pointer"
              >
                دواتر
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
