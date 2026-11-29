'use client';

import React, { useRef, useState } from 'react';
import { SafeImage } from '@/components/ui/SafeImage';
import Link from 'next/link';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Artwork, getArtworkDepartmentLabel } from '@/data/artworks';
import { useLanguage } from '@/context/LanguageContext';
import { Box, Sparkles, Eye, ArrowUpRight } from 'lucide-react';

interface ArtCardProps {
  artwork: Artwork;
  index: number;
}

export const ArtCard = React.memo(function ArtCard({ artwork, index }: ArtCardProps) {
  const { locale, isRTL } = useLanguage();
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  // Fluid 3D Perspective Tilt Physics
  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);

  const springConfig = { damping: 20, stiffness: 260, mass: 0.1 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  const rotateX = useTransform(smoothY, [0, 1], [7, -7]);
  const rotateY = useTransform(smoothX, [0, 1], [-7, 7]);
  const glareX = useTransform(smoothX, [0, 1], ['0%', '100%']);
  const glareY = useTransform(smoothY, [0, 1], ['0%', '100%']);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    mouseX.set(x);
    mouseY.set(y);
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    mouseX.set(0.5);
    mouseY.set(0.5);
  };

  // Localized texts with defensive optional chaining
  const title = artwork?.title?.[locale] || artwork?.title?.ckb || artwork?.title?.en || '';
  const artist = artwork?.artist?.[locale] || artwork?.artist?.ckb || artwork?.artist?.en || '';
  const medium = artwork?.medium?.[locale] || artwork?.medium?.ckb || artwork?.medium?.en || '';
  const department = getArtworkDepartmentLabel(artwork?.departmentLabel || artwork?.department, locale);
  const categoryLabel = artwork?.categoryLabel?.[locale] || artwork?.categoryLabel?.ckb || artwork?.categoryLabel?.en || '';

  return (
    <motion.div
      initial={{ opacity: 0, y: 35 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.65, delay: (index % 4) * 0.1, ease: [0.21, 0.47, 0.32, 0.98] }}
      style={{
        perspective: 1100,
        contentVisibility: 'auto',
        containIntrinsicSize: '320px',
      }}
      className="w-full"
    >
      <Link href={`/artworks/${artwork.slug}`} className="block focus:outline-none">
        <motion.div
          ref={cardRef}
          onMouseMove={handleMouseMove}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          style={{
            rotateX,
            rotateY,
            transformStyle: 'preserve-3d',
          }}
          whileTap={{ scale: 0.97 }}
          className="group relative flex flex-col rounded-lg sm:rounded-2xl bg-white/60 dark:bg-[#131834]/55 border border-white/65 dark:border-white/15 hover:border-indigo-400/50 dark:hover:border-indigo-300/40 shadow-glass-card hover:shadow-glass-card-hover dark:shadow-glass-dark transition-all duration-300 overflow-hidden cursor-pointer backdrop-blur-sm md:backdrop-blur-2xl"
        >
          {/* Dynamic Specular Glare / Sheen Follower */}
          <motion.div
            className="pointer-events-none absolute -inset-px rounded-lg sm:rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-30"
            style={{
              background: `radial-gradient(circle 280px at ${glareX} ${glareY}, rgba(129, 140, 248, 0.2), transparent 70%)`,
            }}
          />

          {/* Top Fine Border Specular Line */}
          <div className="absolute inset-x-8 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/90 dark:via-indigo-300/35 to-transparent pointer-events-none z-20" />

          {/* Image Container with Dynamic Aspect Ratio (Square on mobile 3-col grid, 4:3 on desktop) */}
          <div className="relative w-full aspect-square sm:aspect-[4/3] overflow-hidden bg-indigo-50/60 dark:bg-slate-950/60 flex items-center justify-center p-1 sm:p-2">
            <SafeImage
              src={artwork.imageUrl}
              alt={title}
              fill
              priority={index < 3}
              className="object-contain object-center p-0.5 sm:p-1 transition-transform duration-700 ease-out group-hover:scale-105"
            />

            {/* Soft Vignette Gradient over image */}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-indigo-950/10 to-transparent z-10" />

            {/* Top Floating Badges */}
            <div className="absolute top-1 sm:top-2.5 inset-x-1 sm:inset-x-2.5 z-20 flex items-center justify-between pointer-events-none gap-0.5 sm:gap-1">
              {/* Category Pill */}
              <span className="px-1 sm:px-2 py-0.2 sm:py-0.5 rounded-full text-[7px] sm:text-[9px] md:text-[10px] font-medium tracking-tight sm:tracking-wide bg-white/25 dark:bg-slate-950/60 text-white border border-white/30 dark:border-white/15 backdrop-blur-sm md:backdrop-blur-xl shadow-sm truncate max-w-[55%] sm:max-w-none">
                {categoryLabel}
              </span>

              {/* 3D / AR Indicator Badge */}
              {artwork.has3DModel ? (
                <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1 sm:px-2 py-0.2 sm:py-0.5 rounded-full text-[7px] sm:text-[9px] md:text-[10px] font-bold tracking-wider bg-indigo-500/45 text-white border border-white/40 backdrop-blur-sm md:backdrop-blur-xl shadow-[0_0_14px_rgba(99,102,241,0.45)] shrink-0">
                  <Box className="w-2 h-2 sm:w-3 sm:h-3 text-indigo-100 animate-spin-slow" />
                  <span>3D</span>
                </span>
              ) : (
                <span className="px-1 sm:px-1.5 py-0.2 rounded-full text-[7px] sm:text-[9px] md:text-[10px] text-white/90 font-mono bg-black/40 backdrop-blur-md border border-white/20 shrink-0">
                  {artwork.year}
                </span>
              )}
            </div>

            {/* Hover Inspect Indicator Center */}
            <div className="absolute inset-0 z-20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
              <div className="flex items-center gap-1 sm:gap-2 px-1.5 sm:px-3.5 py-0.5 sm:py-1.5 rounded-full bg-white/80 dark:bg-[#131834]/85 border border-white/80 dark:border-indigo-300/35 text-indigo-950 dark:text-indigo-100 text-[8px] sm:text-xs font-semibold backdrop-blur-sm md:backdrop-blur-xl shadow-glass-pill">
                <Eye className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-indigo-600 dark:text-indigo-300" />
                <span>
                  {artwork.has3DModel
                    ? locale === 'ckb'
                      ? '۳D'
                      : '3D'
                    : locale === 'ckb'
                    ? '۲.٥D'
                    : '2.5D'}
                </span>
              </div>
            </div>
          </div>

          {/* Artwork Editorial Inscription */}
          <div className="relative z-20 p-1.5 sm:p-3 md:p-5 flex flex-col justify-between flex-1 gap-1 sm:gap-2.5">
            <div className="flex flex-col gap-0.5 sm:gap-1">
              {/* Department Tag */}
              <div className="flex items-center justify-between text-[7.5px] sm:text-[10px] md:text-[11px] text-slate-500 dark:text-indigo-200/65">
                <span className="truncate max-w-[85%] sm:max-w-none font-medium">{department}</span>
                <span className="hidden sm:inline font-mono text-[8px] sm:text-[10px] text-indigo-600 dark:text-indigo-300 shrink-0">{artwork.dimensions}</span>
              </div>

              {/* Title */}
              <h3 className="text-[10px] sm:text-sm md:text-base font-bold text-slate-900 dark:text-parchment-pure group-hover:text-indigo-700 dark:group-hover:text-indigo-300 transition-colors duration-200 line-clamp-1 leading-tight sm:leading-snug">
                {title}
              </h3>

              {/* Artist Moniker */}
              <p className="text-[8.5px] sm:text-xs text-slate-600 dark:text-indigo-100/75 font-medium flex items-center gap-1 sm:gap-1.5 truncate">
                <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-indigo-500/75 dark:bg-indigo-300/75 shrink-0" />
                <span className="truncate">{artist}</span>
              </p>
            </div>

            {/* Medium and Action Footnote */}
            <div className="pt-1 sm:pt-2 md:pt-3 border-t border-indigo-950/10 dark:border-white/[0.08] flex items-center justify-between text-[7.5px] sm:text-xs">
              <span className="text-[7.5px] sm:text-[10px] md:text-[11px] text-slate-500 dark:text-indigo-200/55 truncate max-w-[75%] sm:max-w-[70%]">
                {medium}
              </span>

              <div className="flex items-center gap-0.5 sm:gap-1 text-indigo-600 dark:text-indigo-300 group-hover:text-indigo-800 dark:group-hover:text-white transition-colors font-medium text-[8px] sm:text-xs shrink-0">
                <ArrowUpRight
                  className={`w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                    isRTL ? 'rotate-90' : ''
                  }`}
                />
              </div>
            </div>
          </div>
        </motion.div>
      </Link>
    </motion.div>
  );
});
