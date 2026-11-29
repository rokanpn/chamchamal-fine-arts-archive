'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';

export function SplashScreen() {
  const pathname = usePathname();
  const isHome = pathname === '/';

  const [isVisible, setIsVisible] = useState(isHome);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const dismissSplash = useCallback(() => {
    setIsVisible(false);
  }, []);

  // Trigger splash screen every time the visitor loads or navigates to the homepage ('/')
  useEffect(() => {
    if (pathname === '/') {
      setIsVisible(true);
    } else {
      setIsVisible(false);
    }
  }, [pathname]);

  // Configure video playback rate & autoplay whenever splash is visible
  useEffect(() => {
    if (!isVisible) return;

    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.currentTime = 0;
      videoEl.defaultMuted = true;
      videoEl.muted = true;
      videoEl.defaultPlaybackRate = 1.35;
      videoEl.playbackRate = 1.35;

      const playPromise = videoEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Ignore autoplay restriction errors; user can dismiss with Skip button
        });
      }
    }
  }, [isVisible]);

  // Lock body and html scroll while splash screen is active
  useEffect(() => {
    if (!isVisible) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevTouchAction = document.body.style.touchAction;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.touchAction = prevTouchAction;
    };
  }, [isVisible]);

  const applyPlaybackRate = useCallback(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    videoEl.muted = true;
    videoEl.defaultPlaybackRate = 1.35;
    if (videoEl.playbackRate !== 1.35) {
      videoEl.playbackRate = 1.35;
    }
  }, []);

  if (!isHome) return null;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="chamchamal-video-splash"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
          }}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#cfc6bc] overflow-hidden select-none pointer-events-auto"
          aria-live="polite"
          aria-label="Chamchamal Fine Arts Institute Intro"
        >
          {/* Fullscreen Portrait Video (Mobile cover, Tablet/Desktop centered contain on #cfc6bc) */}
          <video
            ref={videoRef}
            src="/splash-logo.mp4"
            autoPlay
            muted
            playsInline
            preload="auto"
            onLoadedMetadata={applyPlaybackRate}
            onPlaying={applyPlaybackRate}
            onEnded={dismissSplash}
            onError={dismissSplash}
            className="w-full h-[100dvh] object-cover md:w-auto md:max-w-full md:object-contain block pointer-events-none"
          />

          {/* Small Subtle Frosted-Glass Skip Button (Bottom Center) */}
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.35 }}
            onClick={dismissSplash}
            className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[10000] text-xs px-4 py-1.5 rounded-full backdrop-blur-xl bg-black/25 hover:bg-black/35 text-white border border-white/35 shadow-[0_6px_20px_rgba(0,0,0,0.18)] font-medium cursor-pointer active:scale-95 transition-all"
            aria-label="تێپەڕاندن"
          >
            تێپەڕاندن
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
