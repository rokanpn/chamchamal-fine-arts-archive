'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { SafeImage } from '@/components/ui/SafeImage';
import { motion } from 'framer-motion';
import { STUDENTS_DATA } from '@/data/students';
import { ARTWORKS_DATA } from '@/data/artworks';
import { useArchive } from '@/context/ArchiveContext';
import { toSameOriginMediaUrl } from '@/lib/mediaStorage';
import { useLanguage } from '@/context/LanguageContext';
import { 
  GraduationCap, 
  Sparkles, 
  MapPin, 
  ArrowUpRight, 
  Palette, 
  Award,
  Layers 
} from 'lucide-react';

export function StudentsIndexClient() {
  const { locale, isRTL } = useLanguage();
  const { students: archiveStudents, artworks: archiveArtworks } = useArchive();
  const [selectedDept, setSelectedDept] = useState<string>('all');

  const allStudents = archiveStudents.length > 0 ? archiveStudents : STUDENTS_DATA;
  const allArtworks = archiveArtworks.length > 0 ? archiveArtworks : ARTWORKS_DATA;

  const departments = useMemo(() => {
    return [
      { key: 'all', label: { ckb: 'هەموو قوتابیان و دەرچووان', ar: 'جميع الطلبة والخريجين', en: 'All Artists & Alumni' } },
      { key: 'painting', label: { ckb: 'شێوەکاری', ar: 'الفن التشكيلي', en: 'Painting' } },
      { key: 'sculpture', label: { ckb: 'پەیکەرسازی', ar: 'النحت', en: 'Sculpture' } },
      { key: 'ceramics', label: { ckb: 'سیرامیک', ar: 'الخزف', en: 'Ceramics' } },
    ];
  }, []);

  const filteredStudents = useMemo(() => {
    if (selectedDept === 'all') return allStudents;
    return allStudents.filter((s) => {
      const deptEn = (s?.department?.en || '').toLowerCase();
      const deptCkb = (s?.department?.ckb || '').toLowerCase();
      if (selectedDept === 'painting') return deptEn.includes('painting') || deptCkb.includes('شێوەکاری');
      if (selectedDept === 'sculpture') return deptEn.includes('sculpture') || deptCkb.includes('پەیکەر');
      if (selectedDept === 'ceramics') return deptEn.includes('ceramic') || deptCkb.includes('سیرامیک');
      return true;
    });
  }, [allStudents, selectedDept]);

  return (
    <div className="flex flex-col gap-8 sm:gap-14 w-full max-w-full overflow-x-hidden pb-24 sm:pb-12 safe-bottom">
      {/* Header */}
      <section className="relative pt-4 sm:pt-8 flex flex-col items-center text-center w-full max-w-3xl mx-auto px-1 sm:px-6 overflow-visible">
        <div
          dir={isRTL ? 'rtl' : 'ltr'}
          className="inline-flex items-center gap-2 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-2xl sm:rounded-full bg-gold/10 border border-gold/30 text-gold-dark dark:text-gold-light text-[11px] sm:text-sm font-medium tracking-wide mb-3 sm:mb-4 shadow-gold-glow max-w-full text-center"
        >
          <GraduationCap className="w-4 h-4 text-gold shrink-0" />
          <span className="whitespace-normal break-words text-center leading-relaxed">
            {locale === 'ckb'
              ? 'تۆماری خوێندکاران و هونەرمەندانی پەیمانگە'
              : locale === 'ar'
              ? 'دليل طلبة وخريجي معهد الفنون الجميلة'
              : 'Student Artists & Alumni Directory'}
          </span>
        </div>

        {/* Title Container */}
        <div className="w-full overflow-visible">
          <h1
            className="text-xl sm:text-3xl md:text-4xl font-bold text-stone-900 dark:text-parchment-pure text-balance leading-relaxed break-words whitespace-normal"
          >
            {locale === 'ckb'
              ? 'داهێنەرانی پەیمانگەی چەمچەماڵ'
              : locale === 'ar'
              ? 'مبدعو معهد الفنون الجميلة في جمجمال'
              : 'Artists & Creators of Chamchamal'}
          </h1>
        </div>

        <p className="mt-2 sm:mt-4 text-xs sm:text-sm md:text-base text-stone-600 dark:text-museum-secondary w-full max-w-2xl leading-relaxed break-words whitespace-normal text-balance px-1 sm:px-0">
          {locale === 'ckb'
            ? 'تۆمارێکی زیندووی دەرچووان و قوتابیانی پەیمانگە؛ لەگەڵ دەقی هونەری، ناسنامەی داهێنان، و ئەو بەرهەمانەی کە لە ئەرشیفی دیجیتاڵیدا پارێزراون.'
            : locale === 'ar'
            ? 'سجل حي يضم نخبة خريجي وطلبة المعهد عبر مختلف الدفعات، مع بياناتهم الفنية ومعارض أعمالهم الدائمة.'
            : 'A living curatorial register celebrating the artists, scholars, and sculptors shaping contemporary Kurdish fine arts across all academic cohorts.'}
        </p>

        {/* Department Filters */}
        <div
          role="tablist"
          className="mt-5 sm:mt-8 w-full max-w-full flex flex-nowrap sm:flex-wrap sm:justify-center items-center gap-2 overflow-x-auto pb-2 sm:pb-0 scrollbar-none no-scrollbar px-1"
        >
          {departments.map((dept) => {
            const isSelected = selectedDept === dept.key;
            const label = dept?.label?.[locale] || dept?.label?.ckb || dept?.label?.en || '';

            return (
              <button
                key={dept.key}
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedDept(dept.key)}
                className={`relative px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-all duration-200 select-none flex items-center gap-2 active:scale-95 ${
                  isSelected
                    ? 'text-white font-bold'
                    : 'text-slate-700 dark:text-indigo-100/75 hover:text-slate-950 dark:hover:text-white bg-white/55 dark:bg-[#131834]/55 border border-white/65 dark:border-white/15 md:backdrop-blur-xl shadow-sm'
                }`}
              >
                {isSelected && (
                  <motion.div
                    layoutId="active-student-dept-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 shadow-indigo-glow -z-10"
                  />
                )}
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Student Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8 w-full">
        {filteredStudents.map((student) => {
          const name = student?.fullName?.[locale] || student?.fullName?.ckb || student?.fullName?.en || '';
          const dept = student?.department?.[locale] || student?.department?.ckb || student?.department?.en || '';
          const cohort = student?.cohort?.[locale] || student?.cohort?.ckb || student?.cohort?.en || '';
          const statement = student?.statement?.[locale] || student?.statement?.ckb || student?.statement?.en || '';

          // Resolve student artworks from live archive and filter strictly to valid image URLs
          const studentArtworks = allArtworks
            .filter(
              (a) =>
                (Array.isArray(student.artworkSlugs) && student.artworkSlugs.includes(a.slug)) ||
                a.artistId === student.id ||
                a.artistId === student.slug,
            )
            .map((art) => ({
              ...art,
              resolvedThumb: toSameOriginMediaUrl(art.imageUrl || art.thumbnailUrl),
            }))
            .filter((art) => Boolean(art.resolvedThumb));

          return (
            <div
              key={student.id}
              className="group relative min-w-0 rounded-2xl sm:rounded-3xl bg-white/95 md:bg-white/60 dark:bg-[#131834]/95 md:dark:bg-[#131834]/55 border border-white/65 dark:border-white/15 hover:border-indigo-400/50 dark:hover:border-indigo-300/40 shadow-glass-card hover:shadow-glass-card-hover dark:shadow-glass-dark p-4 sm:p-6 flex flex-col justify-between overflow-hidden md:backdrop-blur-2xl transition-all duration-300"
            >
                {/* Top Specular Line */}
                <div className="absolute inset-x-8 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />

                <div className="flex flex-col gap-4">
                  {/* Avatar and Cohort Header */}
                  <div className="flex items-center gap-4">
                    <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-gold/40 shadow-inner-gold group-hover:border-gold transition-colors shrink-0">
                      <SafeImage
                        src={student.avatarUrl}
                        alt={name}
                        fill
                        className="object-cover grayscale contrast-125 group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>

                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] font-semibold text-gold uppercase tracking-wider truncate">
                        {dept}
                      </span>
                      <Link href={`/students/${student.id}`} className="group-hover:text-gold transition-colors">
                        <h2 className="text-lg font-bold text-parchment-pure truncate">
                          {name}
                        </h2>
                      </Link>
                      <span className="text-xs text-museum-secondary font-mono truncate">
                        {cohort}
                      </span>
                    </div>
                  </div>

                  {/* Curatorial Statement Snippet */}
                  <p className="text-xs text-parchment-muted italic leading-relaxed line-clamp-3 mt-1">
                    &ldquo;{statement}&rdquo;
                  </p>

                  {/* Archived Pieces Thumbnails Preview */}
                  {studentArtworks.length > 0 && (
                    <div className="mt-2 pt-3 border-t border-museum-divider flex flex-col gap-2">
                      <span className="text-[10px] font-medium text-museum-secondary uppercase tracking-wider">
                        {locale === 'ckb'
                          ? `بەرهەمە ئەرشیفکراوەکان (${studentArtworks.length}):`
                          : locale === 'ar'
                          ? `الأعمال المؤرشفة (${studentArtworks.length}):`
                          : `Archived Masterworks (${studentArtworks.length}):`}
                      </span>

                      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                        {studentArtworks.slice(0, 6).map((art) => (
                          <Link
                            key={art.id}
                            href={`/artworks/${art.slug}`}
                            className="group/art relative w-12 h-12 rounded-xl overflow-hidden border border-white/15 hover:border-gold/50 transition-all shrink-0 bg-slate-900/40"
                            title={art?.title?.[locale] || art?.title?.ckb || art?.title?.en || ''}
                          >
                            <SafeImage
                              src={art.resolvedThumb}
                              alt={art?.title?.[locale] || art?.title?.ckb || art?.title?.en || ''}
                              fill
                              fallbackSrc=""
                              className="object-cover group-hover/art:scale-110 transition-transform"
                            />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Action */}
                <div className="pt-6">
                  <Link
                    href={`/students/${student.id}`}
                    className="w-full py-2.5 rounded-full bg-obsidian-elevated/70 hover:bg-gold hover:text-obsidian border border-museum-border hover:border-gold text-parchment text-xs font-semibold flex items-center justify-center gap-2 transition-all duration-300 shadow-glass-pill"
                  >
                    <span>{locale === 'ckb' ? 'بینینی پۆرتفۆلیۆی تەواو' : locale === 'ar' ? 'عرض السيرة الفنية الكاملة' : 'View Complete Portfolio'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}
