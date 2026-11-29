'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useArchive, DEFAULT_DEPARTMENTS_CONFIG, DepartmentId } from '@/context/ArchiveContext';
import { useLanguage } from '@/context/LanguageContext';
import { SafeImage } from '@/components/ui/SafeImage';
import { 
  Palette, 
  Sparkles, 
  Box, 
  Layers, 
  X
} from 'lucide-react';

/**
 * Robust image component that resolves idb:// and remote media URLs without crashing Next.js
 */
function DepartmentThumbnailImage({ src, alt }: { src: string; alt: string }) {
  return (
    <SafeImage
      src={src}
      alt={alt}
      fill
      className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
      fallbackSrc="https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=1200&q=80"
    />
  );
}

/**
 * Format western numbers into Kurdish/Arabic eastern numerals based on locale
 */
export function formatLocalizedNumber(num: number | string, locale: 'ckb' | 'ar' | 'en'): string {
  const str = String(num);
  if (locale === 'en') return str;
  const easternDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return str.replace(/\d/g, (d) => easternDigits[parseInt(d, 10)]);
}

/**
 * Lightweight 60fps Count-Up Hook with easeOutExpo
 */
function useCountUp(end: number, duration: number = 1100): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let startTime: number | null = null;
    let animId: number;

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const ease = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setCount(Math.round(ease * end));
      if (progress < 1) {
        animId = requestAnimationFrame(step);
      }
    };

    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [end, duration]);

  return count;
}

export function RealTimeDashboard() {
  const { artworks, departmentsConfig } = useArchive();
  const { t, locale } = useLanguage();
  const [selectedDept, setSelectedDept] = useState<'painting' | 'sculpture' | 'ceramics' | null>(null);

  // 1. Dynamic Metric Computations: Only Artworks, 3D Scans, and strictly 3 Departments
  const totalArtworksCount = artworks.length;
  const total3DCount = useMemo(() => {
    return artworks.filter((item) => item.has3DModel || Boolean(item.modelUrl)).length;
  }, [artworks]);

  // Strictly 3 Academic and Historic Departments
  const departmentsCount = 3;

  // Animated Count-Up Values
  const animatedArtworks = useCountUp(totalArtworksCount, 1200);
  const animated3D = useCountUp(total3DCount, 900);
  const animatedDepts = useCountUp(departmentsCount, 700);

  // 2. The 3 Authentic Departments of the Institute:
  //    - شێوەکاری (Painting)
  //    - پەیکەرسازی (Sculpture)
  //    - سیرامیک (Ceramics)
  const departmentData = useMemo(() => {
    const paintingCfg = departmentsConfig?.painting || DEFAULT_DEPARTMENTS_CONFIG.painting;
    const sculptureCfg = departmentsConfig?.sculpture || DEFAULT_DEPARTMENTS_CONFIG.sculpture;
    const ceramicsCfg = departmentsConfig?.ceramics || DEFAULT_DEPARTMENTS_CONFIG.ceramics;

    return [
      {
        id: 'painting' as DepartmentId,
        title: t.dashboard.paintingTitle || (locale === 'ckb' ? 'شێوەکاری' : locale === 'ar' ? 'الفنون التشكيلية' : 'Painting'),
        badgeLabel: locale === 'ckb' ? 'بەشی شێوەکاری' : locale === 'ar' ? 'قسم الفنون التشكيلية' : 'Painting Department',
        tagline: t.dashboard.paintingDesc,
        desc:
          locale === 'ckb'
            ? 'بەشی شێوەکاری گرنگی دەدات بە هونەرەکانی وێنەکێشان، تەکنیکی ڕەنگ (زەیتی، ئەکریلیک، ئاوی)، هێڵکاری ئەکادیمی، کۆمپۆزیشن و گوزارشتکردنی هونەریی هاوچەرخ.'
            : locale === 'ar'
            ? 'يركز قسم الفنون التشكيلية على فنون الرسم وتقنيات الألوان (الزيتي والأكريليك والمائي)، والتخطيط الأكاديمي، والتكوين والتعبير الفني المعاصر.'
            : 'The Painting Department focuses on fine drawing, color techniques (oil, acrylic, watercolor), academic composition, and contemporary visual expression.',
        thumbnailUrl: paintingCfg?.coverImage || DEFAULT_DEPARTMENTS_CONFIG.painting.coverImage,
        icon: Palette,
      },
      {
        id: 'sculpture' as DepartmentId,
        title: t.dashboard.sculptureTitle || (locale === 'ckb' ? 'پەیکەرسازی' : locale === 'ar' ? 'النحت والتجسيم' : 'Sculpture'),
        badgeLabel: locale === 'ckb' ? 'بەشی پەیکەرسازی' : locale === 'ar' ? 'قسم النحت' : 'Sculpture Department',
        tagline: t.dashboard.sculptureDesc,
        desc:
          locale === 'ckb'
            ? 'بەشی پەیکەرسازی تایبەتە بە هونەری قەبارە و بەرجەستەکردنی فۆرمەکان لە ڕێگەی داتاشینی بەرد، دار، گەچ، برۆنز و پێکهێنانی پەیکەری مۆدێرن و ئەکادیمی.'
            : locale === 'ar'
            ? 'يختص قسم النحت والتجسيم بفنون الحجم وتشكيل الكتل عبر نحت الحجر والخشب والجبس والبرونز، وصناعة الأعمال النحتية الأكاديمية والمعاصرة.'
            : 'The Sculpture Department specializes in three-dimensional form through carving stone, wood, plaster, and bronze, bridging classical and modern sculpture.',
        thumbnailUrl: sculptureCfg?.coverImage || DEFAULT_DEPARTMENTS_CONFIG.sculpture.coverImage,
        icon: Box,
      },
      {
        id: 'ceramics' as DepartmentId,
        title: t.dashboard.ceramicsTitle || (locale === 'ckb' ? 'سیرامیک' : locale === 'ar' ? 'الخزف والسيراميك' : 'Ceramics'),
        badgeLabel: locale === 'ckb' ? 'بەشی سیرامیک' : locale === 'ar' ? 'قسم الخزف والسيراميك' : 'Ceramics Department',
        tagline: t.dashboard.ceramicsDesc,
        desc:
          locale === 'ckb'
            ? 'بەشی سیرامیک هونەر و تەکنیکی شێوەپێدانی قوڕ، بەکارهێنانی چەرخەی گۆزەگەری، شووشەبەندی (گڵەیز) و سووتاندن لە کوورەدا بۆ دروستکردنی کاری هونەری نەمر لەخۆدەگرێت.'
            : locale === 'ar'
            ? 'يشمل قسم الخزف والسيراميك فنون وتقنيات تشكيل الطين، واستخدام دولاب الخزف، والتزجيج، والحرق الحراري لصناعة أعمال خزفية فنية خالدة.'
            : 'The Ceramics Department encompasses clay forming, wheel throwing, glazing chemistry, and kiln firing to craft timeless functional and sculptural ceramic art.',
        thumbnailUrl: ceramicsCfg?.coverImage || DEFAULT_DEPARTMENTS_CONFIG.ceramics.coverImage,
        icon: Sparkles,
      },
    ];
  }, [departmentsConfig, locale, t.dashboard]);

  const activeDept = useMemo(
    () => departmentData.find((d) => d.id === selectedDept) || null,
    [departmentData, selectedDept]
  );

  return (
    <div className="w-full max-w-6xl mx-auto px-0 sm:px-4 mt-10 sm:mt-16 flex flex-col gap-8 sm:gap-10 select-none">
      {/* ========================================================
          1. Continuous Organic Glass Capsule: Live Stats Banner
         ======================================================== */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8 }}
        className="relative w-full rounded-2xl sm:rounded-[2.5rem] md:rounded-[3rem] backdrop-blur-sm md:backdrop-blur-2xl bg-white/60 dark:bg-[#11162E]/60 border border-white/70 dark:border-indigo-300/20 shadow-glass-card dark:shadow-glass-dark p-4 sm:p-8 md:p-12 overflow-hidden flex flex-col gap-4 sm:gap-8"
      >
        {/* Soft Ambient Radial Glow Behind Capsule */}
        <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/90 dark:via-indigo-300/40 to-transparent" />
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[520px] h-52 bg-indigo-400/15 dark:bg-indigo-500/20 blur-[100px] pointer-events-none rounded-full" />

        {/* Live Status Sub-Header Bar */}
        <div className="flex items-center justify-between gap-2 pb-3 sm:pb-6 border-b border-indigo-950/10 dark:border-white/[0.08] relative z-10">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="p-1.5 sm:p-2 rounded-xl bg-indigo-500/10 dark:bg-indigo-400/15 text-indigo-600 dark:text-indigo-300 border border-indigo-400/25 shadow-sm shrink-0">
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-pulse text-indigo-600 dark:text-indigo-300" />
            </span>
            <div className="flex flex-col text-start min-w-0">
              <span className="text-[11px] sm:text-xs font-mono font-bold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider truncate">
                {t.dashboard.academicAnalytics}
              </span>
              <span className="text-[10px] sm:text-xs text-slate-500 dark:text-indigo-100/60 font-sans truncate hidden xs:inline sm:inline">
                {t.dashboard.realtimeBoardSubtitle}
              </span>
            </div>
          </div>

          {/* Real-Time Live Status Pill */}
          <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] sm:text-xs font-mono shadow-sm backdrop-blur-md shrink-0">
            <span className="relative flex h-1.5 w-1.5 sm:h-2 sm:w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 sm:h-2 sm:w-2 bg-emerald-500" />
            </span>
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider">
              {t.dashboard.liveBadge}
            </span>
          </div>
        </div>

        {/* 3 Real-time Metrics: Total Artworks, 3D Scans, Academic Departments */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4 md:gap-0 relative z-10 items-center">
          {/* Metric 1: Total Artworks */}
          <div className="flex flex-col items-center md:items-start text-center md:text-start px-1 sm:px-2 md:px-6">
            <div className="flex items-center gap-1 sm:gap-2 mb-1 sm:mb-2">
              <Palette className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
              <span className="text-[9px] sm:text-[11px] font-mono font-bold uppercase tracking-wider text-slate-600 dark:text-indigo-100/70 truncate">
                {t.dashboard.totalArtworksPill}
              </span>
            </div>
            <div className="flex items-baseline gap-1 sm:gap-2">
              <span className="text-2xl sm:text-4xl md:text-6xl font-black text-indigo-700 dark:text-indigo-300 font-serif tracking-tight dark:drop-shadow-[0_0_18px_rgba(129,140,248,0.55)]">
                {formatLocalizedNumber(animatedArtworks, locale)}
              </span>
              <span className="text-[10px] sm:text-xs text-slate-500 dark:text-indigo-200/50 font-mono">
                {locale === 'ckb' ? 'بەرهەم' : locale === 'ar' ? 'عمل' : 'Works'}
              </span>
            </div>
            <div className="mt-2 hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-mono text-indigo-700 dark:text-indigo-200 bg-indigo-500/10 dark:bg-indigo-400/15 border border-indigo-400/25 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 dark:bg-indigo-300 animate-pulse" />
              <span>{t.dashboard.historicalOverlayArtworks}</span>
            </div>
          </div>

          {/* Vertical Separator 1 */}
          <div className="hidden md:block w-[1px] h-20 bg-gradient-to-b from-transparent via-indigo-400/30 to-transparent self-center justify-self-center" />

          {/* Metric 2: 3D Scans */}
          <div className="flex flex-col items-center text-center px-1 sm:px-2 md:px-6">
            <div className="flex items-center gap-1 sm:gap-2 mb-1 sm:mb-2">
              <Box className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-violet-600 dark:text-violet-300 animate-pulse shrink-0" />
              <span className="text-[9px] sm:text-[11px] font-mono font-bold uppercase tracking-wider text-slate-600 dark:text-indigo-100/70 truncate">
                {t.dashboard.scansPill}
              </span>
            </div>
            <div className="flex items-baseline gap-1 sm:gap-2">
              <span className="text-2xl sm:text-4xl md:text-6xl font-black text-slate-900 dark:text-white font-serif tracking-tight dark:drop-shadow-[0_0_18px_rgba(167,139,250,0.55)]">
                {formatLocalizedNumber(animated3D, locale)}
              </span>
              <span className="text-[10px] sm:text-xs text-slate-500 dark:text-indigo-200/50 font-mono">
                {locale === 'ckb' ? 'مۆدێل' : locale === 'ar' ? 'مجسم' : '3D Models'}
              </span>
            </div>
            <div className="mt-2 hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-mono text-violet-700 dark:text-violet-200 bg-violet-500/10 dark:bg-violet-400/15 border border-violet-400/25 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-500 dark:bg-violet-300 animate-pulse" />
              <span>{t.dashboard.historicalOverlayScans}</span>
            </div>
          </div>

          {/* Vertical Separator 2 */}
          <div className="hidden md:block w-[1px] h-20 bg-gradient-to-b from-transparent via-indigo-400/30 to-transparent self-center justify-self-center" />

          {/* Metric 3: Academic Departments (Strictly 3) */}
          <div className="flex flex-col items-center md:items-end text-center md:text-end px-1 sm:px-2 md:px-6">
            <div className="flex items-center gap-1 sm:gap-2 mb-1 sm:mb-2">
              <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-600 dark:text-sky-300 shrink-0" />
              <span className="text-[9px] sm:text-[11px] font-mono font-bold uppercase tracking-wider text-slate-600 dark:text-indigo-100/70 truncate">
                {t.dashboard.departmentsPill}
              </span>
            </div>
            <div className="flex items-baseline gap-1 sm:gap-2">
              <span className="text-2xl sm:text-4xl md:text-6xl font-black text-indigo-700 dark:text-indigo-300 font-serif tracking-tight dark:drop-shadow-[0_0_18px_rgba(125,211,252,0.5)]">
                {formatLocalizedNumber(animatedDepts, locale)}
              </span>
              <span className="text-[10px] sm:text-xs text-slate-500 dark:text-indigo-200/50 font-mono">
                {locale === 'ckb' ? 'بەش' : locale === 'ar' ? 'أقسام' : 'Depts'}
              </span>
            </div>
            <div className="mt-2 hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-mono text-sky-700 dark:text-sky-200 bg-sky-500/10 dark:bg-sky-400/15 border border-sky-400/25 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-500 dark:bg-sky-300" />
              <span>{t.dashboard.historicalOverlayDepts}</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ========================================================
          2. Modern & Soft Departments Section (Minimalist & Elegant)
         ======================================================== */}
      <div className="flex flex-col gap-6 sm:gap-8 mt-2">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1 sm:px-2">
          <div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />
              <span className="text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                {locale === 'ckb' ? 'پۆلێنکاری و بەشە مێژووییەکان' : locale === 'ar' ? 'التصنيف الأكاديمي والأقسام' : 'Academic Classifications'}
              </span>
            </div>
            <h4 className="text-lg sm:text-2xl md:text-3xl font-bold text-slate-900 dark:text-parchment-pure font-serif mt-1 break-words whitespace-normal">
              {locale === 'ckb' ? 'بەشە فەرمییەکانی پەیمانگە' : locale === 'ar' ? 'الأقسام الرسمية للمعهد' : 'Official Institute Departments'}
            </h4>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-indigo-100/70 font-sans max-w-md leading-relaxed break-words whitespace-normal">
            {locale === 'ckb'
              ? 'سێ بەشە ئەکادیمییە سەرەکییەکەی پەیمانگەی هونەرە جوانەکانی چەمچەماڵ؛ مەڵبەندی ڕەسەنی داهێنان و پاراستنی کەلەپوور.'
              : locale === 'ar'
              ? 'الأقسام الأكاديمية الثلاثة الرئيسية لمعهد الفنون الجميلة في جمجمال؛ منارة الإبداع والأصالة.'
              : 'The three core academic departments of Chamchamal Fine Arts Institute; preserving cultural heritage through fine creation.'}
          </p>
        </div>

        {/* 3 Modern Soft Department Cards (3-column interactive selector) */}
        <div className="grid grid-cols-3 gap-2 sm:gap-5 md:gap-6 lg:gap-8">
          {departmentData.map((dept, index) => {
            const Icon = dept.icon;
            const isSelected = selectedDept === dept.id;
            return (
              <motion.div
                key={dept.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="h-full"
              >
                <button
                  type="button"
                  onClick={() =>
                    setSelectedDept((prev) => (prev === dept.id ? null : dept.id))
                  }
                  aria-expanded={isSelected}
                  className={`group relative flex flex-col w-full h-full rounded-xl sm:rounded-2xl md:rounded-3xl bg-white/60 dark:bg-[#131834]/55 border transition-all duration-300 overflow-hidden backdrop-blur-sm md:backdrop-blur-2xl cursor-pointer active:scale-[0.98] text-center focus:outline-none ${
                    isSelected
                      ? 'ring-2 ring-indigo-400/70 dark:ring-indigo-300/60 border-indigo-400/70 dark:border-indigo-300/50 shadow-glass-card-hover dark:shadow-[0_18px_45px_-8px_rgba(99,102,241,0.38)] -translate-y-0.5'
                      : 'border-white/60 dark:border-white/15 hover:border-indigo-400/50 dark:hover:border-indigo-300/40 shadow-glass-card hover:shadow-glass-card-hover dark:shadow-glass-dark hover:-translate-y-1'
                  }`}
                >
                  {/* Subtle Top Glass Highlight */}
                  <div
                    className={`absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-transparent to-transparent transition-all duration-300 ${
                      isSelected
                        ? 'via-indigo-500 dark:via-indigo-300'
                        : 'via-white/90 dark:via-indigo-300/40 group-hover:via-indigo-400'
                    }`}
                  />

                  {/* High Quality Image Container with Gentle Gradient */}
                  <div className="relative w-full aspect-[4/3] sm:aspect-[16/11] overflow-hidden bg-indigo-50/60 dark:bg-slate-950/60">
                    <DepartmentThumbnailImage
                      src={dept.thumbnailUrl}
                      alt={dept.title}
                    />
                    {/* Soft smooth gradient overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-indigo-950/20 to-transparent" />

                    {/* Minimalist Floating Icon Badge */}
                    <div className="absolute top-1.5 start-1.5 sm:top-4 sm:start-4 z-10 flex items-center gap-1 sm:gap-1.5 px-1.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-white/25 dark:bg-slate-950/55 border border-white/40 dark:border-white/15 text-white text-xs font-medium backdrop-blur-sm md:backdrop-blur-xl shadow-sm">
                      <Icon className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-white sm:text-indigo-200 shrink-0" />
                      <span className="hidden sm:inline text-[11px] font-semibold">{dept.badgeLabel}</span>
                    </div>
                  </div>

                  {/* Clean Centered Title Only */}
                  <div className="p-2.5 sm:p-4 md:p-5 flex items-center justify-center flex-1">
                    <h4
                      className={`text-xs sm:text-base md:text-xl font-bold font-serif transition-colors truncate ${
                        isSelected
                          ? 'text-indigo-700 dark:text-indigo-300'
                          : 'text-slate-900 dark:text-parchment-pure group-hover:text-indigo-700 dark:group-hover:text-indigo-300'
                      }`}
                    >
                      {dept.title}
                    </h4>
                  </div>
                </button>
              </motion.div>
            );
          })}
        </div>

        {/* Expandable Frosted-Glass Department Info Window */}
        <AnimatePresence initial={false}>
          {activeDept && (
            <motion.div
              key="department-info-drawer"
              initial={{ opacity: 0, height: 0, y: -8 }}
              animate={{ opacity: 1, height: 'auto', y: 0 }}
              exit={{ opacity: 0, height: 0, y: -8 }}
              transition={{
                type: 'spring',
                stiffness: 320,
                damping: 28,
                opacity: { duration: 0.22 },
              }}
              className="overflow-hidden"
            >
              <div className="relative rounded-2xl sm:rounded-3xl backdrop-blur-sm md:backdrop-blur-2xl bg-white/65 dark:bg-[#131834]/65 border border-white/75 dark:border-indigo-300/25 shadow-glass-card dark:shadow-glass-dark p-4 sm:p-6 text-start">
                {/* Subtle Top Highlight */}
                <div className="absolute top-0 inset-x-10 h-px bg-gradient-to-r from-transparent via-indigo-400/50 dark:via-indigo-300/40 to-transparent pointer-events-none" />

                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => setSelectedDept(null)}
                  className="absolute top-3.5 end-3.5 sm:top-4 sm:end-4 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/60 dark:bg-white/[0.08] hover:bg-white/90 dark:hover:bg-white/15 border border-white/70 dark:border-white/15 text-[10px] sm:text-xs font-medium text-slate-600 dark:text-indigo-100/80 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer active:scale-95"
                  aria-label={locale === 'ckb' ? 'داخستن' : locale === 'ar' ? 'إغلاق' : 'Close'}
                >
                  <X className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {locale === 'ckb' ? 'داخستن' : locale === 'ar' ? 'إغلاق' : 'Close'}
                  </span>
                </button>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeDept.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 pe-10 sm:pe-20"
                  >
                    {(() => {
                      const ActiveIcon = activeDept.icon;
                      return (
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-indigo-500/20 via-violet-500/15 to-sky-400/20 border border-indigo-400/35 dark:border-indigo-300/30 flex items-center justify-center text-indigo-600 dark:text-indigo-300 shrink-0 shadow-sm">
                          <ActiveIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                      );
                    })()}

                    <div className="flex flex-col gap-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h5 className="text-base sm:text-xl font-bold text-slate-900 dark:text-parchment-pure font-serif">
                          {activeDept.title}
                        </h5>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-indigo-500/12 dark:bg-indigo-400/15 text-indigo-700 dark:text-indigo-200 border border-indigo-400/25">
                          {activeDept.badgeLabel}
                        </span>
                      </div>

                      {activeDept.tagline && (
                        <p className="text-xs sm:text-sm font-medium text-indigo-700/85 dark:text-indigo-200/90">
                          {activeDept.tagline}
                        </p>
                      )}

                      <p className="text-xs sm:text-sm text-slate-600 dark:text-indigo-100/75 leading-relaxed">
                        {activeDept.desc}
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
