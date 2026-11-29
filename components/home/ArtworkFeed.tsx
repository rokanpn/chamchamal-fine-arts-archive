'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArtworkCategory, CATEGORIES } from '@/data/artworks';
import { ArtCard } from '@/components/ui/ArtCard';
import { useLanguage } from '@/context/LanguageContext';
import { useArchive } from '@/context/ArchiveContext';

const FEED_PAGE_SIZE = 24;

export function ArtworkFeed() {
  const { locale } = useLanguage();
  const { artworks } = useArchive();
  const [selectedCategory, setSelectedCategory] = useState<ArtworkCategory>('all');
  const [visibleCount, setVisibleCount] = useState(FEED_PAGE_SIZE);

  // Reset pagination when switching categories
  useEffect(() => {
    setVisibleCount(FEED_PAGE_SIZE);
  }, [selectedCategory]);

  // Filtered artworks computation using dynamic archive store
  const filteredArtworks = useMemo(() => {
    if (selectedCategory === 'all') return artworks;
    return artworks.filter((item) => item.category === selectedCategory);
  }, [artworks, selectedCategory]);

  const visibleArtworks = useMemo(
    () => filteredArtworks.slice(0, visibleCount),
    [filteredArtworks, visibleCount],
  );

  return (
    <section id="gallery-feed" className="relative flex flex-col gap-5 sm:gap-8 scroll-mt-24">
      {/* Category Filter Pill Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-indigo-950/10 dark:border-white/[0.08] pb-3 sm:pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-indigo-500 dark:bg-indigo-300 shadow-[0_0_8px_rgba(99,102,241,0.6)]" />
            <h2 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-parchment-pure">
              {locale === 'ckb'
                ? 'پێشانگای بەرهەمە هەڵبژێردراوەکان'
                : locale === 'ar'
                ? 'المعرض الرئيسي للأعمال المختارة'
                : 'Curated Permanent Collection'}
            </h2>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-600 dark:text-indigo-100/65 mt-0.5 sm:mt-1">
            {locale === 'ckb'
              ? 'تەواوی شاکارە هونەرییەکان، پەیکەرەکان و نموونە سێ ڕەهەندییەکان'
              : locale === 'ar'
              ? 'مجموعة فريدة تضم روائع الرسم، النحت، الخزف وفنون الطباعة'
              : 'Select masterworks across painting, academic sculpture, ceramics & prints'}
          </p>
        </div>

        {/* Scrollable Filter Pill Bar */}
        <div
          role="tablist"
          aria-label="Artwork Categories"
          className="w-full max-w-full flex flex-nowrap items-center gap-1.5 sm:gap-2 overflow-x-auto pb-2 sm:pb-0 scrollbar-none no-scrollbar px-1 sm:w-auto"
        >
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.key;
            const label = cat.label?.[locale] || cat.label?.ckb || cat.label?.en || '';

            return (
              <button
                key={cat.key}
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedCategory(cat.key)}
                className={`relative px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-medium whitespace-nowrap transition-all duration-200 select-none flex items-center gap-1.5 sm:gap-2 active:scale-95 ${
                  isSelected
                    ? 'text-white font-bold'
                    : 'text-slate-700 dark:text-indigo-100/75 hover:text-slate-950 dark:hover:text-white bg-white/55 dark:bg-[#131834]/55 border border-white/65 dark:border-white/15 md:backdrop-blur-xl shadow-sm'
                }`}
              >
                {/* Active Sliding Frosted Gradient Pill */}
                {isSelected && (
                  <motion.div
                    layoutId="active-category-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 shadow-indigo-glow -z-10"
                  />
                )}
                <span>{label}</span>
                <span
                  className={`text-[9px] sm:text-[10px] px-1.5 py-0.2 rounded-full ${
                    isSelected ? 'bg-white/25 text-white font-bold' : 'bg-indigo-500/10 dark:bg-white/10 text-indigo-700 dark:text-indigo-200'
                  }`}
                >
                  {cat.key === 'all'
                    ? artworks.length
                    : artworks.filter((a) => a.category === cat.key).length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2-Column Mobile & Responsive Gallery Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {visibleArtworks.map((artwork, idx) => (
          <div
            key={artwork.id}
            className={artwork.featured && idx === 0 ? 'sm:col-span-2 lg:col-span-2' : ''}
          >
            <ArtCard
              artwork={artwork}
              index={idx}
            />
          </div>
        ))}
      </div>

      {visibleCount < filteredArtworks.length && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + FEED_PAGE_SIZE)}
            className="px-6 py-2.5 rounded-full bg-white/75 dark:bg-[#131834]/80 border border-indigo-300/50 dark:border-gold/35 text-xs font-bold text-indigo-700 dark:text-gold hover:bg-indigo-50 dark:hover:bg-gold/15 transition-all active:scale-95 shadow-sm"
          >
            {locale === 'ckb'
              ? 'زیاتر ببینە'
              : locale === 'ar'
              ? 'عرض المزيد'
              : 'Load More'}{' '}
            ({visibleArtworks.length}/{filteredArtworks.length})
          </button>
        </div>
      )}
    </section>
  );
}
