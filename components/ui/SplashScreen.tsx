'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';

const SPLASH_SEEN_KEY = 'chamchamal_splash_seen_v1';

interface SplashScreenProps {
  onSplashComplete?: () => void;
}

export function SplashScreen({ onSplashComplete }: SplashScreenProps = {}) {
  const pathname = usePathname();
  const isHome = pathname === '/';

  const [isVisible, setIsVisible] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const initialFallbackTimerRef = useRef<number | null>(null);
  const maxSafetyTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (initialFallbackTimerRef.current !== null) {
      window.clearTimeout(initialFallbackTimerRef.current);
      initialFallbackTimerRef.current = null;
    }
    if (maxSafetyTimerRef.current !== null) {
      window.clearTimeout(maxSafetyTimerRef.current);
      maxSafetyTimerRef.current = null;
    }
  }, []);

  const markComplete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    try {
      sessionStorage.setItem(SPLASH_SEEN_KEY, '1');
    } catch {
      // ignore storage errors
    }
    if (typeof document !== 'undefined') {
      delete document.documentElement.dataset.splashActive;
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('chamchamal:splash-complete'));
    }
    onSplashComplete?.();
  }, [onSplashComplete]);

  const dismissSplash = useCallback(() => {
    clearTimers();
    setIsVisible(false);
    markComplete();
  }, [clearTimers, markComplete]);

  // Show splash ONLY once per browser session on the homepage ('/')
  useEffect(() => {
    if (!isHome) {
      setIsVisible(false);
      return;
    }

    let alreadySeen = false;
    try {
      alreadySeen = sessionStorage.getItem(SPLASH_SEEN_KEY) === '1';
    } catch {
      alreadySeen = false;
    }

    if (alreadySeen) {
      setIsVisible(false);
      markComplete();
    } else {
      completedRef.current = false;
      if (typeof document !== 'undefined') {
        document.documentElement.dataset.splashActive = 'true';
      }
      setIsVisible(true);
    }
  }, [isHome, markComplete]);

  // Start 4s autoplay/load fallback + 10s safety cap; clear initial fallback once playback begins
  useEffect(() => {
    if (!isVisible) return;

    clearTimers();
    initialFallbackTimerRef.current = window.setTimeout(() => {
      dismissSplash();
    }, 4000);
    maxSafetyTimerRef.current = window.setTimeout(() => {
      dismissSplash();
    }, 10000);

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
          // Ignore autoplay restriction errors; 4s fallback or Skip button dismisses splash
        });
      }
    }

    return () => {
      clearTimers();
    };
  }, [isVisible, clearTimers, dismissSplash]);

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

  const clearInitialFallback = useCallback(() => {
    if (initialFallbackTimerRef.current !== null) {
      window.clearTimeout(initialFallbackTimerRef.current);
      initialFallbackTimerRef.current = null;
    }
  }, []);

  const handleVideoPlaying = useCallback(() => {
    applyPlaybackRate();
    clearInitialFallback();
  }, [applyPlaybackRate, clearInitialFallback]);

  const handleVideoTimeUpdate = useCallback(() => {
    const videoEl = videoRef.current;
    if (videoEl && videoEl.currentTime > 0.1) {
      clearInitialFallback();
    }
  }, [clearInitialFallback]);

  if (!isHome) return null;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="chamchamal-video-splash"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
          }}
          style={{ transform: 'translateZ(0)', willChange: 'opacity' }}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#cfc6bc] overflow-hidden select-none pointer-events-auto"
          aria-live="polite"
          aria-label="Chamchamal Fine Arts Institute Intro"
        >
          {/* Hardware-accelerated Fullscreen Portrait Video */}
          <video
            ref={videoRef}
            src="/splash-logo.mp4"
            autoPlay
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            onLoadedMetadata={applyPlaybackRate}
            onPlaying={handleVideoPlaying}
            onTimeUpdate={handleVideoTimeUpdate}
            onEnded={dismissSplash}
            onError={dismissSplash}
            style={{ transform: 'translateZ(0)', willChange: 'opacity' }}
            className="w-full h-[100dvh] object-cover md:w-auto md:max-w-full md:object-contain block pointer-events-none"
          />

          {/* Subtle Clickable Skip Button (Bottom Corner) */}
          <button
            type="button"
            onClick={dismissSplash}
            className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] end-5 z-[10000] text-xs px-3.5 py-1.5 rounded-full bg-black/35 hover:bg-black/50 text-white border border-white/35 shadow-[0_6px_20px_rgba(0,0,0,0.22)] font-medium cursor-pointer active:scale-95 transition-all"
            aria-label="تێپەڕاندن / Skip"
          >
            تێپەڕاندن / Skip
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
