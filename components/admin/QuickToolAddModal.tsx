'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AtelierTool } from '@/data/tools';
import { useArchive } from '@/context/ArchiveContext';
import { useLanguage } from '@/context/LanguageContext';
import { FileUploadDropzone } from './FileUploadDropzone';
import { 
  X, 
  Plus, 
  Wrench, 
  Sparkles, 
  Box, 
  Check, 
  Layers 
} from 'lucide-react';

interface QuickToolAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onToolCreated: (createdTool: AtelierTool) => void;
}

const PRESET_TOOL_IMAGES = [
  'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1582562124811-c09040d0a901?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?auto=format&fit=crop&w=600&q=80',
];

export function QuickToolAddModal({ isOpen, onClose, onToolCreated }: QuickToolAddModalProps) {
  const { addTool } = useArchive();
  const { locale, isRTL } = useLanguage();

  const [nameCkb, setNameCkb] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [category, setCategory] = useState<'painting' | 'sculpture' | 'ceramics' | 'calligraphy'>('painting');
  const [imageUrl, setImageUrl] = useState(PRESET_TOOL_IMAGES[0]);
  const [glbUrl, setGlbUrl] = useState('https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/AntiqueCamera/glTF-Binary/AntiqueCamera.glb');
  const [descriptionCkb, setDescriptionCkb] = useState('');
  const [materialsCkb, setMaterialsCkb] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const generatedSlug = (nameEn || nameCkb)
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-') + '-' + Date.now().toString().slice(-4);

    const categoryLabels: Record<string, { ckb: string; ar: string; en: string }> = {
      painting: { ckb: 'شێوەکاری و ڕەنگ', ar: 'الرسم والتلوين', en: 'Painting & Pigments' },
      sculpture: { ckb: 'پەیکەرسازی و بەرد', ar: 'النحت وتشكيل الحجر', en: 'Sculpture & Stone' },
      ceramics: { ckb: 'سیرامیک و ئاگر', ar: 'الخزف والفنون النارية', en: 'Ceramics & Kiln' },
      calligraphy: { ckb: 'خۆشنووسی و مەرەکەب', ar: 'الخط والمداد', en: 'Calligraphy & Inks' },
    };

    const newTool: AtelierTool = {
      id: `tool-${Date.now()}`,
      slug: generatedSlug,
      name: {
        ckb: nameCkb || 'ئامرازی نوێی ئاتلیێ',
        ar: nameAr || nameCkb || 'أداة أكاديمية جديدة',
        en: nameEn || 'New Atelier Instrument',
      },
      category,
      categoryLabel: categoryLabels[category] || categoryLabels.painting,
      description: {
        ckb: descriptionCkb || 'کەرەستەیەکی پیشەیی بەکارهاتوو لە ئاتلیێی پەیمانگەی چەمچەماڵ.',
        ar: descriptionCkb || 'أداة احترافية مستخدمة في محترفات معهد جمجمال.',
        en: 'Professional studio instrument used in Chamchamal Fine Arts ateliers.',
      },
      historicalSignificance: {
        ckb: 'بەشێک لە کەلەپوور و مێژووی دەستڕەنگینی هونەرمەندانی پەیمانگە.',
        ar: 'جزء من تراث المعهد وتاريخه الفني.',
        en: 'Part of the institute material heritage.',
      },
      bestPractices: {
        ckb: 'ڕاگرتنی لە شوێنی وشک و پاککردنەوەی بەردەوام.',
        ar: 'الحفظ في مكان جاف والتنظيف الدوري.',
        en: 'Store in a dry location and maintain regularly.',
      },
      materials: {
        ckb: materialsCkb || 'کەرەستەی ئەکادیمی',
        ar: 'مواد أكاديمية',
        en: 'Archival atelier materials',
      },
      origin: {
        ckb: 'پەیمانگەی هونەرە جوانەکانی چەمچەماڵ',
        ar: 'معهد الفنون الجميلة بجمجمال',
        en: 'Chamchamal Fine Arts Institute Foundry',
      },
      glbUrl: glbUrl || 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/AntiqueCamera/glTF-Binary/AntiqueCamera.glb',
      imageUrl: imageUrl || PRESET_TOOL_IMAGES[0],
      galleryImages: [imageUrl || PRESET_TOOL_IMAGES[0]],
      videoUrl: '',
      videoTitle: { ckb: '', ar: '', en: '' },
      audioDuration: '2:15 Min',
      usageInstructions: { ckb: '', ar: '', en: '' },
      proTips: { ckb: [], ar: [], en: [] },
      usedInArtworkSlugs: [],
    };

    addTool(newTool);
    onToolCreated(newTool);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      dir={isRTL ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden rounded-2xl bg-white dark:bg-[#121629] border border-slate-200 dark:border-white/15 shadow-2xl"
      >
        {/* Sticky Header */}
        <header className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 dark:bg-gold/15 text-indigo-600 dark:text-gold flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                {locale === 'ckb' ? 'زیادکردنی خێرای کەرەستەی نوێ' : 'Quick Add Atelier Instrument'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {locale === 'ckb'
                  ? 'کەرەستەکە دەخرێتە نێو لیستی گشتی ئاتلیێ.'
                  : 'Registered in the Institute tools archive.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Scrollable Body */}
        <form id="quick-tool-modal-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Tool Name in Kurdish & English */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                ناوی کەرەستە (کوردی) *
              </label>
              <input
                type="text"
                required
                value={nameCkb}
                onChange={(e) => setNameCkb(e.target.value)}
                placeholder="نموونە: فڵچەی فیلبێرت"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                Name (English)
              </label>
              <input
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="e.g. Filbert Brush No. 8"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
              />
            </div>
          </div>

          {/* Category Select */}
          <div>
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
              {locale === 'ckb' ? 'بەش / پۆلێن' : 'Category & Discipline'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'painting', label: locale === 'ckb' ? 'شێوەکاری' : 'Painting' },
                { id: 'sculpture', label: locale === 'ckb' ? 'پەیکەرسازی' : 'Sculpture' },
                { id: 'ceramics', label: locale === 'ckb' ? 'سیرامیک' : 'Ceramics' },
                { id: 'calligraphy', label: locale === 'ckb' ? 'خۆشنووسی' : 'Calligraphy' },
              ].map((cat) => (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => setCategory(cat.id as any)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border text-center transition-all cursor-pointer ${
                    category === cat.id
                      ? 'bg-indigo-600 dark:bg-gold/20 text-white dark:text-gold-light border-indigo-600 dark:border-gold shadow-sm'
                      : 'bg-slate-50 dark:bg-black/30 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tool Photo Dropzone */}
          <FileUploadDropzone
            mediaType="image"
            compact={true}
            value={imageUrl}
            label={locale === 'ckb' ? 'وێنەی فۆتۆگرافی کەرەستە' : 'Instrument Photograph'}
            optional={false}
            onChange={(url) => setImageUrl(url)}
          />

          {/* Optional 3D GLB Dropzone */}
          <FileUploadDropzone
            mediaType="model3d"
            compact={true}
            value={glbUrl}
            label={locale === 'ckb' ? 'مۆدێلی ۳D / AR (ئارەزوومەندانە)' : '3D Photogrammetry GLB (Optional)'}
            optional={true}
            presets={[
              { label: 'Camera', url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/AntiqueCamera/glTF-Binary/AntiqueCamera.glb' },
              { label: 'Bottle', url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/WaterBottle/glTF-Binary/WaterBottle.glb' },
              { label: 'Helmet', url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/DamagedHelmet/glTF-Binary/DamagedHelmet.glb' },
            ]}
            onChange={(url) => setGlbUrl(url)}
          />

          {/* Short Description */}
          <div>
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
              {locale === 'ckb' ? 'پێناسەی کورت' : 'Short Atelier Description'}
            </label>
            <input
              type="text"
              value={descriptionCkb}
              onChange={(e) => setDescriptionCkb(e.target.value)}
              placeholder="تایبەتمەندی بەکارهێنانی ئەم ئامرازە لە پەیمانگەدا..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
            />
          </div>
        </form>

        {/* Sticky Footer */}
        <footer className="shrink-0 border-t border-slate-200 dark:border-white/10 p-4 flex items-center justify-end gap-3 bg-slate-50 dark:bg-[#0d1122]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-full text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-200/80 dark:bg-white/10 cursor-pointer"
          >
            {locale === 'ckb' ? 'پاشگەزبوونەوە' : 'Cancel'}
          </button>
          <button
            type="submit"
            form="quick-tool-modal-form"
            className="px-6 py-2.5 rounded-full bg-indigo-600 dark:bg-gold text-white dark:text-obsidian font-extrabold text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{locale === 'ckb' ? 'پاشەکەوتکردن' : 'Save Tool'}</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
