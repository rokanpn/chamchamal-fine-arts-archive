'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '@/context/LanguageContext';
import { RealTimeDashboard } from '@/components/home/RealTimeDashboard';
import { QRScannerModal } from '@/components/qr/QRScannerModal';
import { 
  QrCode, 
  Sparkles, 
  Box, 
  X, 
  Camera, 
  ArrowUpRight
} from 'lucide-react';

interface CuratorialHeroProps {
  onScanClick?: () => void;
  onExploreClick?: () => void;
}

export function CuratorialHero({ onScanClick, onExploreClick }: CuratorialHeroProps) {
  const { t, locale } = useLanguage();
  const [showQRModal, setShowQRModal] = useState(false);

  return (
    <>
      <section className="relative pt-4 sm:pt-10 md:pt-12 pb-8 sm:pb-16 md:pb-24 flex flex-col items-center text-center w-full max-w-6xl mx-auto px-1 sm:px-6 overflow-x-hidden">

        {/* 1. Curatorial Badge: Soft Frosted Glass Capsule */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 px-3 sm:px-4 py-1 sm:py-1.5 rounded-full bg-white/60 dark:bg-[#141A36]/60 border border-white/70 dark:border-indigo-300/25 text-indigo-700 dark:text-indigo-200 text-xs font-medium tracking-wide mb-3 sm:mb-5 shadow-glass-pill dark:shadow-glass-dark md:backdrop-blur-2xl select-none max-w-full"
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-500 dark:bg-indigo-300 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500 dark:bg-indigo-300 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
          </span>
          <span className="text-[10px] sm:text-xs font-semibold break-words whitespace-normal">
            {t.hero.topBadge}
          </span>
        </motion.div>

        {/* 2. Refined, Proportionate Editorial Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className={`text-xl sm:text-3xl md:text-5xl font-bold tracking-tight text-slate-900 dark:text-parchment-pure leading-tight sm:leading-[1.24] w-full max-w-3xl break-words whitespace-normal text-balance px-1 ${
            locale === 'en' ? 'font-serif' : 'font-kurdish'
          } dark:[text-shadow:_0_2px_24px_rgba(8,11,26,0.85),_0_0_40px_rgba(129,140,248,0.18)]`}
        >
          {t.hero.instituteName}
        </motion.h1>

        {/* Subtitle: Official Institute Designation */}
        <motion.h2
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.18 }}
          className="text-xs sm:text-lg md:text-2xl font-semibold text-indigo-600 dark:text-indigo-300 mt-2 sm:mt-4 font-serif tracking-wide w-full max-w-2xl break-words whitespace-normal px-1 dark:drop-shadow-[0_2px_12px_rgba(8,11,26,0.8)]"
        >
          {t.hero.subtitle}
        </motion.h2>

        {/* Organic Curatorial Description */}
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.25 }}
          className="mt-2.5 sm:mt-4 md:mt-5 text-xs sm:text-sm md:text-base text-slate-600 dark:text-indigo-100/75 w-full max-w-2xl font-normal leading-relaxed break-words whitespace-normal text-balance text-center mx-auto line-clamp-3 sm:line-clamp-none px-1"
        >
          {t.hero.description}
        </motion.p>

        {/* 3. Floating Interactive Action Pills */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.32 }}
          className="mt-5 sm:mt-8 md:mt-10 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 w-full sm:w-auto max-w-xs sm:max-w-none mx-auto"
        >
          {/* Primary Action: QR Scanner (Soft Gradient + Outer Glow + Tactile Press) */}
          <motion.button
            whileTap={{ scale: 0.95 }}
            whileHover={{ scale: 1.03 }}
            onClick={() => {
              if (onScanClick) onScanClick();
              else setShowQRModal(true);
            }}
            className="group relative flex items-center justify-center gap-2.5 px-6 sm:px-8 py-3 sm:py-3.5 rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 text-white font-bold text-xs sm:text-sm shadow-indigo-glow hover:shadow-indigo-glow-lg border border-white/40 transition-all duration-300 w-full sm:w-auto overflow-hidden cursor-pointer active:scale-95"
          >
            <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
            <QrCode className="w-4 h-4 text-white group-hover:rotate-6 transition-transform shrink-0" />
            <span>{t.hero.scanQr || 'QR سکان بکە 🔍'}</span>
          </motion.button>

          {/* Virtual 3D Tour (Frosted Glass + Soft Gradient + Outer Glow + Tactile Press) */}
          <Link href="/virtual-tour" className="w-full sm:w-auto">
            <motion.div
              whileTap={{ scale: 0.95 }}
              whileHover={{ scale: 1.03 }}
              className="relative flex items-center justify-center gap-2.5 px-6 sm:px-8 py-3 sm:py-3.5 rounded-full md:backdrop-blur-2xl bg-gradient-to-r from-white/75 via-indigo-50/75 to-violet-50/75 dark:from-[#181F42]/80 dark:via-[#211B4B]/75 dark:to-[#172549]/80 hover:from-white/90 hover:to-indigo-100/90 dark:hover:from-[#202956]/90 dark:hover:to-[#2B2261]/90 border border-white/80 dark:border-indigo-300/30 text-indigo-950 dark:text-indigo-100 text-xs sm:text-sm font-semibold transition-all duration-300 shadow-glass-card hover:shadow-glass-card-hover dark:shadow-[0_12px_32px_-6px_rgba(99,102,241,0.28)] dark:hover:shadow-[0_16px_40px_-6px_rgba(139,92,246,0.42)] active:scale-95 cursor-pointer w-full sm:w-auto group overflow-hidden"
            >
              <Box className="w-4 h-4 text-indigo-600 dark:text-indigo-300 group-hover:rotate-12 transition-transform shrink-0" />
              <span>
                {locale === 'ckb'
                  ? 'گەشتێکی ۳D 👓'
                  : locale === 'ar'
                  ? 'جولة ۳D 👓'
                  : 'Virtual 3D 👓'}
              </span>
            </motion.div>
          </Link>
        </motion.div>

        {/* 4. Organic Glassmorphism Dashboard (Continuous Capsule & Department Flow) */}
        <RealTimeDashboard />
      </section>

      {/* Museum Physical QR Scanner Modal */}
      <QRScannerModal
        isOpen={showQRModal}
        onClose={() => setShowQRModal(false)}
      />
    </>
  );
}
