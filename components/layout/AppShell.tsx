'use client';

import React, { ReactNode, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Navbar } from './Navbar';
import { BottomNav } from './BottomNav';
import { AmbientBackground } from '../ui/AmbientBackground';
import { ServiceWorkerRegister } from '../pwa/ServiceWorkerRegister';
import { OfflineBanner } from '../pwa/OfflineBanner';
import { InstallPrompt } from '../pwa/InstallPrompt';
import { useLanguage } from '@/context/LanguageContext';
import { useAdminBasePath } from '@/context/AdminPathContext';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { locale, t } = useLanguage();
  const pathname = usePathname();
  const adminBasePath = useAdminBasePath();
  const isVirtualTour = pathname === '/virtual-tour' || pathname?.startsWith('/virtual-tour');
  const isAdmin =
    pathname === adminBasePath ||
    pathname?.startsWith(`${adminBasePath}/`) ||
    pathname === '/admin' ||
    pathname?.startsWith('/admin/');
  const hidePublicChrome = isVirtualTour || isAdmin;

  // Defer heavy background animations while the intro splash video is playing
  const [splashFinished, setSplashFinished] = useState(pathname !== '/');

  useEffect(() => {
    if (pathname !== '/') {
      setSplashFinished(true);
      return;
    }

    try {
      const seen = sessionStorage.getItem('chamchamal_splash_seen_v1') === '1';
      if (seen) {
        setSplashFinished(true);
        return;
      }
    } catch {
      // ignore
    }

    const onComplete = () => setSplashFinished(true);
    window.addEventListener('chamchamal:splash-complete', onComplete);
    return () => window.removeEventListener('chamchamal:splash-complete', onComplete);
  }, [pathname]);

  return (
    <div
      className={`relative min-h-screen w-full max-w-full overflow-x-hidden flex flex-col selection:bg-indigo-500/20 selection:text-indigo-900 dark:selection:bg-indigo-400/30 dark:selection:text-indigo-100 transition-colors duration-300 ${
        isAdmin
          ? 'bg-gradient-to-br from-slate-50 via-slate-100 to-indigo-50/40 dark:from-[#080b16] dark:via-[#0d1226] dark:to-[#070a14] text-slate-900 dark:text-parchment'
          : 'bg-transparent text-parchment'
      }`}
    >
      {/* Living Theme-Aware GPU-Accelerated Ambient Background (Deferred until splash finishes; disabled on Virtual Tour & Admin) */}
      {!hidePublicChrome && splashFinished && <AmbientBackground />}

      {/* Main UI Shell Layer */}
      <div className="relative z-10 flex-1 flex flex-col w-full max-w-full overflow-x-hidden">
        {/* PWA Service Worker Registration & Offline Toast */}
        <ServiceWorkerRegister />
        {!hidePublicChrome && <OfflineBanner />}

        {/* Floating Top Navigation (Hidden in 3D Virtual Tour and Admin Studio) */}
        {!hidePublicChrome && <Navbar />}

        {/* Main Exhibition Viewport Container */}
        <main
          className={
            isVirtualTour
              ? 'relative z-10 w-full h-screen overflow-hidden p-0 m-0 max-w-none'
              : isAdmin
              ? 'relative z-10 flex-1 flex flex-col pt-4 sm:pt-6 pb-8 px-3 sm:px-6 md:px-8 max-w-7xl mx-auto w-full min-w-0'
              : 'relative z-10 flex-1 flex flex-col pt-16 sm:pt-24 pb-24 sm:pb-12 px-3 sm:px-6 md:px-8 max-w-7xl mx-auto w-full min-w-0'
          }
        >
          {children}
        </main>

        {/* Mobile PWA Install Prompt (Hidden on 3D Virtual Tour & Admin) */}
        {!hidePublicChrome && <InstallPrompt />}

        {/* Refined Museum Curatorial Footer (Hidden on 3D Virtual Tour & Admin) */}
        {!hidePublicChrome && (
          <footer className="relative z-20 border-t border-white/60 dark:border-white/10 bg-white/65 md:bg-white/50 dark:bg-[#0D1126]/80 md:dark:bg-[#0D1126]/60 md:backdrop-blur-2xl mt-auto py-8 pb-24 md:pb-8 px-4 sm:px-8 print:hidden shadow-[0_-8px_30px_rgba(99,102,241,0.06)] dark:shadow-none">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600 dark:text-museum-secondary">
              <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-center sm:text-start">
                <span className="font-semibold text-slate-900 dark:text-parchment">
                  {t.instituteName}
                </span>
                <span className="hidden sm:inline text-indigo-300 dark:text-museum-caption">•</span>
                <span className="text-[11px] text-slate-500 dark:text-museum-caption font-serif">
                  CHAMCHAMAL FINE ARTS DIGITAL ARCHIVE &copy; {new Date().getFullYear()}
                </span>
              </div>

              <div className="flex items-center gap-2 text-slate-500 dark:text-museum-caption text-[11px] font-mono">
                <span>
                  {locale === 'ckb'
                    ? 'پاراستنی کەلەپووری هونەری هاوچەرخ'
                    : locale === 'ar'
                    ? 'حفظ التراث الفني المعاصر'
                    : 'Contemporary Art Heritage Preservation'}
                </span>
              </div>
            </div>
          </footer>
        )}

        {/* Floating Mobile Bottom Navigation (Hidden in 3D Virtual Tour & Admin) */}
        {!hidePublicChrome && <BottomNav />}
      </div>
    </div>
  );
}
