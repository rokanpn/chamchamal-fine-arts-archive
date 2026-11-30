'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import Image from 'next/image';
import { useArchive } from '@/context/ArchiveContext';
import { useLanguage } from '@/context/LanguageContext';
import { useAdminPath } from '@/context/AdminPathContext';
import { AdminAuthGuard } from '@/components/admin/AdminAuthGuard';
import { AdminShell } from '@/components/admin/AdminShell';
import { FileUploadDropzone } from '@/components/admin/FileUploadDropzone';
const ModelPreviewStudio = dynamic(
  () => import('@/components/admin/ModelPreviewStudio').then((m) => m.ModelPreviewStudio),
  { ssr: false },
);
import { QuickToolAddModal } from '@/components/admin/QuickToolAddModal';
import { ArtworkQRModal } from '@/components/admin/ArtworkQRModal';
import {
  Artwork,
  ArtworkDepartment,
  DEPARTMENT_LABELS,
  getArtworkDepartment,
  ARTWORKS_DATA,
} from '@/data/artworks';
import { parseArtworkDimensions } from '@/lib/dimensions';
import { AtelierTool } from '@/data/tools';
import { IngestionFormData } from '@/types/admin';
import {
  PlusCircle,
  Save,
  Box,
  Sparkles,
  Wrench,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  Palette,
  ExternalLink,
  Search,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  QrCode,
  AlertTriangle,
  Layers,
} from 'lucide-react';

const PRESET_ART_IMAGES = [
  'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1582562124811-c09040d0a901?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1578328819058-b69f3a3b0f6b?auto=format&fit=crop&w=1200&q=80',
];

const PRESET_3D_MODELS = [
  {
    label: 'Ceramics / Vase',
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/WaterBottle/glTF-Binary/WaterBottle.glb',
  },
  {
    label: 'Sculpture / Helmet',
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/DamagedHelmet/glTF-Binary/DamagedHelmet.glb',
  },
  {
    label: 'Lantern',
    url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Lantern/glTF-Binary/Lantern.glb',
  },
];

interface ArtworkFormClientProps {
  mode: 'create' | 'edit';
  slug?: string;
}

export function ArtworkFormClient({ mode, slug }: ArtworkFormClientProps) {
  const { artworks, students, tools, addArtwork, updateArtwork, isHydrated } = useArchive();
  const { locale, isRTL } = useLanguage();
  const { adminPath } = useAdminPath();

  const targetArtwork =
    mode === 'edit' && slug
      ? artworks.find((a) => a.slug === slug || a.id === slug) ||
        ARTWORKS_DATA.find((a) => a.slug === slug)
      : undefined;

  const [langTab, setLangTab] = useState<'ckb' | 'ar' | 'en'>('ckb');
  const [artistMode, setArtistMode] = useState<'student' | 'custom'>('student');
  const [customArtistName, setCustomArtistName] = useState('');
  const [showAdvancedDetails, setShowAdvancedDetails] = useState(false);
  const [showExtraMedia, setShowExtraMedia] = useState(false);
  const [show3DPreview, setShow3DPreview] = useState(true);
  const [localModelPreviewUrl, setLocalModelPreviewUrl] = useState('');
  const [toolSearch, setToolSearch] = useState('');
  const [isQuickToolModalOpen, setIsQuickToolModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const [showQRModal, setShowQRModal] = useState(false);

  const [formData, setFormData] = useState<IngestionFormData>({
    titleCkb: '',
    titleAr: '',
    titleEn: '',
    artistId: students[0]?.id || 'shwan-karim-ahmed',
    category: 'painting',
    department: 'painting',
    mediumCkb: '',
    mediumAr: '',
    mediumEn: '',
    year: new Date().getFullYear(),
    dimensions: '120 × 90 cm',
    width_cm: 120,
    height_cm: 90,
    descriptionCkb: '',
    descriptionAr: '',
    descriptionEn: '',
    curatorialEssayCkb: '',
    curatorialEssayAr: '',
    curatorialEssayEn: '',
    locationInInstituteCkb: 'هۆڵی پێشانگای سەرەکی',
    locationInInstituteAr: 'قاعة المعرض الدائم',
    locationInInstituteEn: 'Main Gallery Hall',
    provenancePedestal: 'GALLERY-PEDESTAL-1',
    imageUrl: '',
    imageFileName: '',
    has3DModel: false,
    hasPedestal: true,
    modelScale: 1.0,
    modelUrl: '',
    modelFileName: '',
    modelVertices: '320,000 Vertices',
    modelPolygons: '640,000 Triangles',
    audioUrl: '',
    audioFileName: '',
    audioDurationSeconds: 140,
    videoUrl: '',
    videoFileName: '',
    videoTitleCkb: 'شیکاری بەرهەم',
    videoTitleAr: 'توثيق العمل',
    videoTitleEn: 'Masterwork Documentary',
    curatorialPdfUrl: '',
    curatorialPdfFileName: '',
    selectedToolSlugs: [],
  });

  // Hydrate fields when editing an existing artwork
  useEffect(() => {
    if (mode === 'edit' && targetArtwork) {
      const parsed = parseArtworkDimensions(
        targetArtwork.dimensions,
        targetArtwork.width_cm,
        targetArtwork.height_cm,
        targetArtwork.aspectRatio
      );
      const w = targetArtwork.width_cm ?? parsed.widthCm;
      const h = targetArtwork.height_cm ?? parsed.heightCm;
      const resolvedDept = getArtworkDepartment(targetArtwork);

      const matchesStudent = students.some((s) => s.id === targetArtwork.artistId);
      if (!matchesStudent && targetArtwork?.artist?.ckb) {
        setArtistMode('custom');
        setCustomArtistName(
          targetArtwork.artist[locale] || targetArtwork.artist.ckb || targetArtwork.artist.en || ''
        );
      }

      setFormData({
        titleCkb: targetArtwork?.title?.ckb || targetArtwork?.title?.en || '',
        titleAr: targetArtwork?.title?.ar || '',
        titleEn: targetArtwork?.title?.en || '',
        artistId: targetArtwork?.artistId || students[0]?.id || '',
        category: resolvedDept,
        department: resolvedDept,
        mediumCkb: targetArtwork?.medium?.ckb || targetArtwork?.medium?.en || '',
        mediumAr: targetArtwork?.medium?.ar || '',
        mediumEn: targetArtwork?.medium?.en || '',
        year: targetArtwork?.year || new Date().getFullYear(),
        dimensions: targetArtwork?.dimensions || `${w} × ${h} cm`,
        width_cm: w,
        height_cm: h,
        descriptionCkb: targetArtwork?.description?.ckb || targetArtwork?.description?.en || '',
        descriptionAr: targetArtwork?.description?.ar || '',
        descriptionEn: targetArtwork?.description?.en || '',
        curatorialEssayCkb: targetArtwork?.curatorialEssay?.ckb || '',
        curatorialEssayAr: targetArtwork?.curatorialEssay?.ar || '',
        curatorialEssayEn: targetArtwork?.curatorialEssay?.en || '',
        locationInInstituteCkb: targetArtwork?.locationInInstitute?.ckb || '',
        locationInInstituteAr: targetArtwork?.locationInInstitute?.ar || '',
        locationInInstituteEn: targetArtwork?.locationInInstitute?.en || '',
        provenancePedestal: targetArtwork.provenancePedestal || '',
        imageUrl: targetArtwork.imageUrl || '',
        imageFileName: '',
        has3DModel: Boolean(targetArtwork.modelUrl),
        hasPedestal: targetArtwork.hasPedestal !== false,
        modelScale:
          typeof targetArtwork.modelScale === 'number' && targetArtwork.modelScale > 0
            ? targetArtwork.modelScale
            : 1.0,
        modelUrl: targetArtwork.modelUrl || '',
        modelFileName: '',
        modelVertices: targetArtwork.modelVertices || '380,000 Vertices',
        modelPolygons: targetArtwork.modelPolygons || '760,000 Triangles',
        audioUrl: targetArtwork.audioUrl || '',
        audioFileName: '',
        audioDurationSeconds: targetArtwork.audioDurationSeconds || 145,
        videoUrl: targetArtwork.videoUrl || '',
        videoFileName: '',
        videoTitleCkb: targetArtwork.videoTitle?.ckb || '',
        videoTitleAr: targetArtwork.videoTitle?.ar || '',
        videoTitleEn: targetArtwork.videoTitle?.en || '',
        curatorialPdfUrl: targetArtwork.curatorialPdfUrl || '',
        curatorialPdfFileName: targetArtwork.curatorialPdfFileName || '',
        selectedToolSlugs: targetArtwork.toolSlugs || [],
      });
    }
  }, [mode, targetArtwork, students, locale]);

  if (mode === 'edit' && isHydrated && !targetArtwork) {
    return (
      <AdminAuthGuard>
        <AdminShell activeSection="artwork-form">
          <div className="flex flex-col items-center justify-center min-h-[50vh] text-center gap-5 p-8 rounded-3xl bg-white/80 dark:bg-slate-900/75 backdrop-blur-2xl border border-slate-200 dark:border-white/10">
            <AlertTriangle className="w-10 h-10 text-amber-500" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {locale === 'ckb' ? 'بەرهەمەکە نەدۆزرایەوە' : 'Artwork Not Found'}
            </h2>
            <Link
              href={adminPath('?tab=artworks')}
              className="px-6 py-2.5 rounded-full bg-indigo-600 dark:bg-gold text-white dark:text-obsidian font-bold text-xs"
            >
              {locale === 'ckb' ? 'گەڕانەوە بۆ بەرهەمەکان' : 'Back to Artworks'}
            </Link>
          </div>
        </AdminShell>
      </AdminAuthGuard>
    );
  }

  const handleDepartmentChange = (dept: ArtworkDepartment) => {
    setFormData((prev) => ({
      ...prev,
      department: dept,
      category: dept,
    }));
  };

  const handleToolToggle = (toolSlug: string) => {
    setFormData((prev) => {
      const exists = prev.selectedToolSlugs.includes(toolSlug);
      return {
        ...prev,
        selectedToolSlugs: exists
          ? prev.selectedToolSlugs.filter((s) => s !== toolSlug)
          : [...prev.selectedToolSlugs, toolSlug],
      };
    });
  };

  const handleToolCreated = (newTool: AtelierTool) => {
    setFormData((prev) => ({
      ...prev,
      selectedToolSlugs: [...prev.selectedToolSlugs, newTool.slug],
    }));
  };

  const filteredTools = tools.filter((tool) => {
    const term = toolSearch.toLowerCase();
    return (
      (tool?.name?.ckb || '').toLowerCase().includes(term) ||
      (tool?.name?.en || '').toLowerCase().includes(term) ||
      (tool?.name?.ar || '').toLowerCase().includes(term)
    );
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (mode === 'create' && (!formData.imageUrl || !formData.imageUrl.trim())) {
      setSubmitError(
        locale === 'ckb'
          ? 'تکایە وێنەی سەرەکیی بەرهەم هەڵبژێرە یان باربکە پێش پاشەکەوتکردن.'
          : 'Please upload or select a primary artwork image before saving.',
      );
      return;
    }

    setIsSubmitting(true);

    const selectedDept: ArtworkDepartment = formData.department || formData.category || 'painting';
    const has3D = Boolean(formData.modelUrl && formData.modelUrl.trim().length > 0);
    const selectedStudent = students.find((s) => s.id === formData.artistId) || students[0];

    const resolvedArtist =
      artistMode === 'custom' && customArtistName.trim()
        ? {
            ckb: customArtistName.trim(),
            ar: customArtistName.trim(),
            en: customArtistName.trim(),
          }
        : selectedStudent
        ? selectedStudent.fullName
        : { ckb: 'هونەرمەندی پەیمانگە', ar: 'فنان المعهد', en: 'Institute Artist' };

    const categoryLabels: Record<ArtworkDepartment, { ckb: string; ar: string; en: string }> = {
      painting: { ckb: 'شێوەکاری', ar: 'رسم تشكيلي', en: 'Painting' },
      sculpture: { ckb: 'پەیکەرسازی', ar: 'نحت وتجسيم', en: 'Sculpture' },
      ceramics: { ckb: 'سیرامیک', ar: 'خزف وسيراميك', en: 'Ceramics' },
    };

    if (mode === 'edit' && targetArtwork) {
      const updatedData: Partial<Artwork> = {
        title: {
          ckb: formData.titleCkb || targetArtwork?.title?.ckb || '',
          ar: formData.titleAr || formData.titleCkb || targetArtwork?.title?.ar || '',
          en: formData.titleEn || formData.titleCkb || targetArtwork?.title?.en || '',
        },
        artist: resolvedArtist,
        artistId:
          artistMode === 'custom' && customArtistName.trim()
            ? 'custom-artist'
            : selectedStudent?.id || targetArtwork.artistId,
        artistBio: selectedStudent ? selectedStudent.bio : targetArtwork.artistBio,
        artistGraduationYear: selectedStudent
          ? selectedStudent.graduationYear
          : targetArtwork.artistGraduationYear,
        category: selectedDept,
        categoryLabel: categoryLabels[selectedDept],
        department: selectedDept,
        departmentLabel: DEPARTMENT_LABELS[selectedDept],
        medium: {
          ckb: formData.mediumCkb || targetArtwork?.medium?.ckb || '',
          ar: formData.mediumAr || formData.mediumCkb || targetArtwork?.medium?.ar || '',
          en: formData.mediumEn || formData.mediumCkb || targetArtwork?.medium?.en || '',
        },
        year: Number(formData.year) || targetArtwork.year,
        dimensions: formData.dimensions || `${formData.width_cm || 120} × ${formData.height_cm || 90} cm`,
        width_cm: formData.width_cm ? Number(formData.width_cm) : targetArtwork.width_cm,
        height_cm: formData.height_cm ? Number(formData.height_cm) : targetArtwork.height_cm,
        imageUrl: formData.imageUrl || targetArtwork.imageUrl,
        has3DModel: has3D,
        hasPedestal: formData.hasPedestal,
        modelScale: formData.modelScale || 1.0,
        modelUrl: has3D ? formData.modelUrl : undefined,
        description: {
          ckb: formData.descriptionCkb || targetArtwork?.description?.ckb || '',
          ar: formData.descriptionAr || formData.descriptionCkb || targetArtwork?.description?.ar || '',
          en: formData.descriptionEn || formData.descriptionCkb || targetArtwork?.description?.en || '',
        },
        curatorialEssay:
          formData.curatorialEssayCkb || formData.curatorialEssayEn
            ? {
                ckb: formData.curatorialEssayCkb || '',
                ar: formData.curatorialEssayAr || formData.curatorialEssayCkb || '',
                en: formData.curatorialEssayEn || formData.curatorialEssayCkb || '',
              }
            : undefined,
        audioUrl: formData.audioUrl || undefined,
        videoUrl: formData.videoUrl || undefined,
        curatorialPdfUrl: formData.curatorialPdfUrl || undefined,
        curatorialPdfFileName: formData.curatorialPdfFileName || undefined,
        toolSlugs: formData.selectedToolSlugs,
      };

      updateArtwork(targetArtwork.slug, updatedData);
      setSavedSlug(targetArtwork.slug);
      setIsSubmitting(false);
      return;
    }

    const generatedSlug =
      (formData.titleEn || formData.titleCkb || 'artwork')
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-') +
      '-' +
      Date.now().toString().slice(-4);

    const newArtwork: Artwork = {
      id: `art-${Date.now()}`,
      slug: generatedSlug,
      title: {
        ckb: formData.titleCkb || formData.titleEn || 'شاکاری نوێی پەیمانگە',
        ar: formData.titleAr || formData.titleCkb || formData.titleEn || 'عمل فني جديد',
        en: formData.titleEn || formData.titleCkb || 'New Archival Masterwork',
      },
      artist: resolvedArtist,
      artistId:
        artistMode === 'custom' && customArtistName.trim()
          ? 'custom-artist'
          : selectedStudent?.id || 'faculty-collection',
      artistBio: selectedStudent
        ? selectedStudent.bio
        : {
            ckb: 'هونەرمەندی پەیمانگەی هونەرە جوانەکانی چەمچەماڵ',
            ar: 'فنان معهد الفنون الجميلة في جمجمال',
            en: 'Artist at Chamchamal Fine Arts Institute',
          },
      artistGraduationYear: selectedStudent ? selectedStudent.graduationYear : 2026,
      category: selectedDept,
      categoryLabel: categoryLabels[selectedDept],
      department: selectedDept,
      departmentLabel: DEPARTMENT_LABELS[selectedDept],
      medium: {
        ckb:
          formData.mediumCkb ||
          (selectedDept === 'ceramics'
            ? 'قوڕی سیرامیک و گڵەیز'
            : selectedDept === 'sculpture'
            ? 'بەرد و بڕۆنز'
            : 'ڕۆنی سەر کانڤاس'),
        ar: formData.mediumAr || formData.mediumCkb || 'تقنية فنية',
        en: formData.mediumEn || formData.mediumCkb || 'Mixed Studio Media',
      },
      year: Number(formData.year) || new Date().getFullYear(),
      dimensions: formData.dimensions || `${formData.width_cm || 120} × ${formData.height_cm || 90} cm`,
      width_cm: formData.width_cm ? Number(formData.width_cm) : 120,
      height_cm: formData.height_cm ? Number(formData.height_cm) : 90,
      imageUrl: formData.imageUrl.trim(),
      aspectRatio: 'portrait',
      has3DModel: has3D,
      hasPedestal: formData.hasPedestal !== false,
      modelScale: formData.modelScale || 1.0,
      modelUrl: has3D ? formData.modelUrl : undefined,
      featured: false,
      description: {
        ckb:
          formData.descriptionCkb ||
          'شاکاری پەسەندکراو لەلایەن ئەرشیفی پەیمانگەی هونەرە جوانەکانی چەمچەماڵ.',
        ar: formData.descriptionAr || formData.descriptionCkb || 'عمل فني في أرشيف معهد جمجمال.',
        en: formData.descriptionEn || formData.descriptionCkb || 'Chamchamal Fine Arts Archive.',
      },
      curatorialEssay:
        formData.curatorialEssayCkb || formData.curatorialEssayEn
          ? {
              ckb: formData.curatorialEssayCkb || '',
              ar: formData.curatorialEssayAr || formData.curatorialEssayCkb || '',
              en: formData.curatorialEssayEn || formData.curatorialEssayCkb || '',
            }
          : undefined,
      audioUrl: formData.audioUrl || undefined,
      audioDurationSeconds: formData.audioDurationSeconds || 145,
      videoUrl: formData.videoUrl || undefined,
      curatorialPdfUrl: formData.curatorialPdfUrl || undefined,
      curatorialPdfFileName: formData.curatorialPdfFileName || undefined,
      locationInInstitute: {
        ckb: formData.locationInInstituteCkb || 'هۆڵی پێشانگای سەرەکی',
        ar: formData.locationInInstituteAr || 'قاعة المعرض الدائم',
        en: formData.locationInInstituteEn || 'Main Gallery Hall',
      },
      provenancePedestal: formData.provenancePedestal || 'GALLERY-PEDESTAL-1',
      physicalPlaqueCode: `CFA-${formData.year || 2026}-${selectedDept.slice(0, 2).toUpperCase()}-${Math.floor(Math.random() * 800 + 100)}`,
      atelierTools: tools
        .filter((t) => formData.selectedToolSlugs.includes(t.slug))
        .map((t) => t.name),
      toolSlugs: formData.selectedToolSlugs,
    };

    addArtwork(newArtwork);
    setSavedSlug(generatedSlug);
    setIsSubmitting(false);
  };

  const departmentCards: {
    id: ArtworkDepartment;
    title: string;
    subtitle: string;
    accent: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'painting',
      title: 'شێوەکاری',
      subtitle: 'Painting Hall',
      accent: 'from-amber-500/20 to-rose-500/15',
      icon: Palette,
    },
    {
      id: 'sculpture',
      title: 'پەیکەرسازی',
      subtitle: 'Sculpture Rotunda',
      accent: 'from-indigo-500/20 to-sky-500/15',
      icon: Box,
    },
    {
      id: 'ceramics',
      title: 'سیرامیک',
      subtitle: 'Ceramics Pavilion',
      accent: 'from-orange-500/20 to-amber-500/15',
      icon: Layers,
    },
  ];

  return (
    <AdminAuthGuard>
      <AdminShell
        activeSection="artwork-form"
        title={
          mode === 'edit'
            ? locale === 'ckb'
              ? 'دەستکاریکردنی بەرهەم'
              : 'Edit Artwork'
            : locale === 'ckb'
            ? 'زیادکردنی بەرهەمی نوێ'
            : 'Add New Artwork'
        }
      >
        <div className="max-w-3xl mx-auto space-y-6 pb-28">
          {/* Header Breadcrumb */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <Link
                href={adminPath('?tab=artworks')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-gold transition-colors w-fit"
              >
                {isRTL ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                <span>{locale === 'ckb' ? 'گەڕانەوە بۆ بەرهەمەکان' : 'Back to Artworks'}</span>
              </Link>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white font-serif">
                {mode === 'edit'
                  ? locale === 'ckb'
                    ? 'دەستکاریکردنی زانیارییەکانی بەرهەم'
                    : 'Edit Masterwork Details'
                  : locale === 'ckb'
                  ? 'زیادکردنی بەرهەمی نوێ بۆ ئەرشیف'
                  : 'Catalog New Masterwork'}
              </h1>
            </div>

            {mode === 'edit' && targetArtwork && (
              <button
                type="button"
                onClick={() => setShowQRModal(true)}
                className="px-3.5 py-2 rounded-full bg-white/80 dark:bg-white/10 border border-slate-200 dark:border-white/15 text-xs font-bold text-slate-800 dark:text-gold flex items-center gap-1.5 hover:border-indigo-400 transition-colors cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{locale === 'ckb' ? 'پلاتی QR' : 'QR Plaque'}</span>
              </button>
            )}
          </div>

          {/* Success Alert */}
          {savedSlug && (
            <div className="p-5 rounded-3xl bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-500/40 backdrop-blur-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <h4 className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
                    {mode === 'edit'
                      ? locale === 'ckb'
                        ? 'گۆڕانکارییەکان بە سەرکەوتوویی پاشەکەوت کران!'
                        : 'Changes saved successfully!'
                      : locale === 'ckb'
                      ? 'بەرهەمە نوێیەکە بە سەرکەوتوویی زیادکرا!'
                      : 'Artwork cataloged successfully!'}
                  </h4>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300/80 mt-0.5">
                    {locale === 'ckb'
                      ? 'لە پەڕەی سەرەکی و هۆڵی پێشانگای ٣D دەستبەجێ دەردەکەوێت.'
                      : 'Now live in the archive directory and 3D Virtual Tour.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/artworks/${savedSlug}`}
                  className="px-4 py-2 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center gap-1.5 hover:bg-emerald-500 transition-colors"
                >
                  <span>{locale === 'ckb' ? 'بینینی بەرهەم' : 'View Live'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                {mode === 'create' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSavedSlug(null);
                      setFormData((prev) => ({
                        ...prev,
                        titleCkb: '',
                        titleAr: '',
                        titleEn: '',
                        descriptionCkb: '',
                        descriptionAr: '',
                        descriptionEn: '',
                        modelUrl: '',
                        modelFileName: '',
                        has3DModel: false,
                      }));
                    }}
                    className="px-4 py-2 rounded-full bg-white/80 dark:bg-white/10 text-slate-800 dark:text-white text-xs font-semibold border border-slate-200 dark:border-white/10"
                  >
                    {locale === 'ckb' ? 'بەرهەمێکی تر' : 'Add Another'}
                  </button>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* ── Card 1: Core Information (زانیارییە سەرەکییەکان) ── */}
            <section className="p-5 sm:p-8 rounded-3xl bg-white dark:bg-[#121629] border border-slate-200 dark:border-white/10 shadow-lg space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/15 dark:bg-gold/15 text-indigo-600 dark:text-gold flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                      {locale === 'ckb' ? '١. زانیارییە سەرەکییەکان' : '1. Core Details'}
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {locale === 'ckb'
                        ? 'تەنها ناونیشان و بەش پێویستن؛ زانیارییەکانی تر ئارەزوومەندانەن'
                        : 'Only title and department are required'}
                    </p>
                  </div>
                </div>

                {/* Language Tabs */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10">
                  {(['ckb', 'ar', 'en'] as const).map((code) => (
                    <button
                      type="button"
                      key={code}
                      onClick={() => setLangTab(code)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        langTab === code
                          ? 'bg-indigo-600 dark:bg-gold text-white dark:text-obsidian shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {code === 'ckb' ? 'کوردی' : code === 'ar' ? 'العربية' : 'EN'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Department Visual Selector Cards */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  {locale === 'ckb' ? 'بەشی پەیمانگە و هۆڵی ٣D *' : 'Department & 3D Hall *'}
                </label>
                <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                  {departmentCards.map((dept) => {
                    const Icon = dept.icon;
                    const active = (formData.department || 'painting') === dept.id;
                    return (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => handleDepartmentChange(dept.id)}
                        className={`p-3 sm:p-4 rounded-2xl border text-center flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                          active
                            ? `bg-gradient-to-br ${dept.accent} border-indigo-500 dark:border-gold ring-2 ring-indigo-500/30 dark:ring-gold/35 shadow-md`
                            : 'bg-slate-50/80 dark:bg-black/30 border-slate-200 dark:border-white/10 hover:border-indigo-300 dark:hover:border-gold/40'
                        }`}
                      >
                        <Icon
                          className={`w-5 h-5 ${
                            active
                              ? 'text-indigo-600 dark:text-gold'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        />
                        <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                          {dept.title}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 hidden sm:block">
                          {dept.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Title & Description in Selected Language */}
              {langTab === 'ckb' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                      ناوی بەرهەم (بە کوردی) *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.titleCkb}
                      onChange={(e) => setFormData({ ...formData, titleCkb: e.target.value })}
                      placeholder="نموونە: گۆزەی گڵینی چەمچەماڵ"
                      className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-indigo-500 dark:focus:border-gold transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                      وەسفی بەرهەم (ئارەزوومەندانە)
                    </label>
                    <textarea
                      rows={3}
                      value={formData.descriptionCkb}
                      onChange={(e) => setFormData({ ...formData, descriptionCkb: e.target.value })}
                      placeholder="کورتەیەک لەسەر بیرۆکە، مێژوو یان تەکنیکی دروستکردن..."
                      className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-indigo-500 dark:focus:border-gold transition-colors"
                    />
                  </div>
                </div>
              )}

              {langTab === 'ar' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                      عنوان العمل الفني بالعربية (اختياري)
                    </label>
                    <input
                      type="text"
                      value={formData.titleAr}
                      onChange={(e) => setFormData({ ...formData, titleAr: e.target.value })}
                      placeholder="مثال: جرة كرميان الخزفية"
                      className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                      الوصف المختصر
                    </label>
                    <textarea
                      rows={3}
                      value={formData.descriptionAr}
                      onChange={(e) => setFormData({ ...formData, descriptionAr: e.target.value })}
                      className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
                    />
                  </div>
                </div>
              )}

              {langTab === 'en' && (
                <div className="space-y-4" dir="ltr">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                      Artwork Title in English (Optional)
                    </label>
                    <input
                      type="text"
                      value={formData.titleEn}
                      onChange={(e) => setFormData({ ...formData, titleEn: e.target.value })}
                      placeholder="e.g. Garmian Earthen Amphora"
                      className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                      Curatorial Synopsis
                    </label>
                    <textarea
                      rows={3}
                      value={formData.descriptionEn}
                      onChange={(e) => setFormData({ ...formData, descriptionEn: e.target.value })}
                      className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
                    />
                  </div>
                </div>
              )}

              {/* Artist / Student Name */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {locale === 'ckb' ? 'ناوی هونەرمەند / خوێندکار' : 'Artist / Student Name'}
                  </label>
                  <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setArtistMode('student')}
                      className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                        artistMode === 'student'
                          ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {locale === 'ckb' ? 'لیستی خوێندکاران' : 'Registered Student'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setArtistMode('custom')}
                      className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                        artistMode === 'custom'
                          ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {locale === 'ckb' ? 'ناوی سەربەخۆ' : 'Custom Name'}
                    </button>
                  </div>
                </div>

                {artistMode === 'student' ? (
                  <select
                    value={formData.artistId}
                    onChange={(e) => setFormData({ ...formData, artistId: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
                  >
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student?.fullName?.[locale] || student?.fullName?.ckb || student?.fullName?.en || ''} (
                        {student.graduationYear})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={customArtistName}
                    onChange={(e) => setCustomArtistName(e.target.value)}
                    placeholder={
                      locale === 'ckb' ? 'ناوی هونەرمەند بنووسە...' : 'Enter artist full name...'
                    }
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
                  />
                )}
              </div>

              {/* Year & Medium Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    {locale === 'ckb' ? 'ساڵی دروستکردن' : 'Year'}
                  </label>
                  <input
                    type="number"
                    value={formData.year}
                    onChange={(e) => setFormData({ ...formData, year: Number(e.target.value) })}
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-sm font-mono text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                    {locale === 'ckb' ? 'کەرەستە / تەکنیک' : 'Medium'}
                  </label>
                  <input
                    type="text"
                    value={formData.mediumCkb}
                    onChange={(e) => setFormData({ ...formData, mediumCkb: e.target.value })}
                    placeholder={
                      formData.department === 'ceramics'
                        ? 'قوڕی سیرامیک و گڵەیز...'
                        : 'ڕۆنی سەر کانڤاس، بڕۆنز...'
                    }
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
                  />
                </div>
              </div>

              {/* Collapsible Extra Details & Atelier Tools */}
              <div className="pt-2 border-t border-slate-200/70 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAdvancedDetails((v) => !v)}
                  className="flex items-center justify-between w-full text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-gold py-1.5 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Wrench className="w-3.5 h-3.5" />
                    <span>
                      {locale === 'ckb'
                        ? 'قەبارە، وتاری شیکاری و کەرەستەکان (ئارەزوومەندانە)'
                        : 'Dimensions, Curatorial Essay & Tools (Optional)'}
                    </span>
                  </span>
                  {showAdvancedDetails ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {showAdvancedDetails && (
                  <div className="mt-4 space-y-5 pt-4 border-t border-slate-200/50 dark:border-white/10">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {locale === 'ckb' ? 'پانی (سم)' : 'Width (cm)'}
                        </label>
                        <input
                          type="number"
                          value={formData.width_cm ?? ''}
                          onChange={(e) => {
                            const val = e.target.value ? Number(e.target.value) : undefined;
                            const h = formData.height_cm ?? 90;
                            setFormData({
                              ...formData,
                              width_cm: val,
                              dimensions: val ? `${val} × ${h} cm` : formData.dimensions,
                            });
                          }}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs font-mono text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {locale === 'ckb' ? 'بەرزایی (سم)' : 'Height (cm)'}
                        </label>
                        <input
                          type="number"
                          value={formData.height_cm ?? ''}
                          onChange={(e) => {
                            const val = e.target.value ? Number(e.target.value) : undefined;
                            const w = formData.width_cm ?? 120;
                            setFormData({
                              ...formData,
                              height_cm: val,
                              dimensions: val ? `${w} × ${val} cm` : formData.dimensions,
                            });
                          }}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs font-mono text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {locale === 'ckb'
                          ? 'وتاری شیکاری و مێژوویی (ئارەزوومەندانە)'
                          : 'Long-Form Curatorial Essay'}
                      </label>
                      <textarea
                        rows={4}
                        value={formData.curatorialEssayCkb}
                        onChange={(e) =>
                          setFormData({ ...formData, curatorialEssayCkb: e.target.value })
                        }
                        className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white"
                      />
                    </div>

                    {/* Linked Atelier Tools */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {locale === 'ckb' ? 'کەرەستەکانی بەرهەمهێنان' : 'Atelier Instruments'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsQuickToolModalOpen(true)}
                          className="px-3 py-1.5 rounded-full bg-indigo-50 dark:bg-gold/15 text-indigo-700 dark:text-gold text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>{locale === 'ckb' ? 'زیادکردنی کەرەستە' : 'Quick Add'}</span>
                        </button>
                      </div>

                      <div className="relative">
                        <input
                          type="text"
                          value={toolSearch}
                          onChange={(e) => setToolSearch(e.target.value)}
                          placeholder={locale === 'ckb' ? 'گەڕان...' : 'Filter tools...'}
                          className="w-full ps-9 pe-4 py-2 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white"
                        />
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto p-1">
                        {filteredTools.map((tool) => {
                          const selected = formData.selectedToolSlugs.includes(tool.slug);
                          return (
                            <button
                              type="button"
                              key={tool.id}
                              onClick={() => handleToolToggle(tool.slug)}
                              className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-start transition-all cursor-pointer ${
                                selected
                                  ? 'bg-indigo-50 dark:bg-gold/15 border-indigo-500 dark:border-gold'
                                  : 'bg-slate-50/70 dark:bg-black/30 border-slate-200 dark:border-white/10'
                              }`}
                            >
                              <div className="relative w-10 h-10 rounded-xl overflow-hidden shrink-0">
                                <Image
                                  src={tool.imageUrl}
                                  alt={tool.name.en}
                                  fill
                                  className="object-cover"
                                />
                              </div>
                              <span className="text-xs font-bold text-slate-800 dark:text-white truncate flex-1">
                                {tool?.name?.[locale] || tool?.name?.ckb || tool?.name?.en || ''}
                              </span>
                              <div
                                className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                                  selected
                                    ? 'bg-indigo-600 dark:bg-gold border-transparent text-white dark:text-obsidian'
                                    : 'border-slate-300 dark:border-white/20 text-transparent'
                                }`}
                              >
                                <Check className="w-3 h-3" />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* ── Card 2: Image & 3D Model (وێنە و مۆدێلی 3D) ── */}
            <section className="p-5 sm:p-8 rounded-3xl bg-white dark:bg-[#121629] border border-slate-200 dark:border-white/10 shadow-lg space-y-6">
              <div className="flex items-center gap-2.5 border-b border-slate-200/70 dark:border-white/10 pb-4">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/15 dark:bg-gold/15 text-indigo-600 dark:text-gold flex items-center justify-center">
                  <ImageIcon className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                    {locale === 'ckb' ? '٢. وێنە و مۆدێلی 3D' : '2. Image & 3D Model'}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {locale === 'ckb'
                      ? 'فایلەکان ڕاستەوخۆ دەخرێنە کۆگای فەرمی archive-media؛ مۆدێلی ٣D بەتەواوی ئارەزوومەندانەیە'
                      : 'Direct archive-media storage upload; 3D model is completely optional'}
                  </p>
                </div>
              </div>

              {/* Primary Image Dropzone */}
              <FileUploadDropzone
                mediaType="image"
                value={formData.imageUrl}
                fileName={formData.imageFileName}
                label={
                  locale === 'ckb'
                    ? 'وێنەی سەرەکیی بەرهەم (JPG, PNG, WebP)'
                    : 'Primary Artwork Image'
                }
                optional={false}
                presets={PRESET_ART_IMAGES.map((url, i) => ({
                  label: `نموونە ${i + 1}`,
                  url,
                }))}
                onChange={(url, name) =>
                  setFormData((prev) => ({ ...prev, imageUrl: url, imageFileName: name }))
                }
              />

              {/* Optional 3D Model (.glb / .gltf) */}
              <div className="pt-5 border-t border-slate-200/70 dark:border-white/10">
                <FileUploadDropzone
                  mediaType="model3d"
                  value={formData.modelUrl || ''}
                  fileName={formData.modelFileName}
                  label={
                    locale === 'ckb'
                      ? 'مۆدێلی 3D (.glb یان .gltf) — ئارەزوومەندانە'
                      : '3D Model (.glb / .gltf) — Optional'
                  }
                  description={
                    locale === 'ckb'
                      ? 'ئەگەر مۆدێلی سێ ڕەهەندیت نییە بەتاڵی جێیبهێڵە، بەرهەمەکە بە وێنە سەرەکییەکە پاشەکەوت دەبێت.'
                      : 'Optional: leave blank for 2D archival artworks.'
                  }
                  optional={true}
                  posterUrl={formData.imageUrl}
                  presets={PRESET_3D_MODELS}
                  onLocalPreviewChange={setLocalModelPreviewUrl}
                  onChange={(url, name) =>
                    setFormData((prev) => ({
                      ...prev,
                      modelUrl: url,
                      modelFileName: name,
                      has3DModel: Boolean(url && url.trim().length > 0),
                    }))
                  }
                />
              </div>

              {/* Collapsible Optional Audio / Video / PDF */}
              <div className="pt-2 border-t border-slate-200/70 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowExtraMedia((v) => !v)}
                  className="flex items-center justify-between w-full text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-gold py-1.5 cursor-pointer"
                >
                  <span>
                    {locale === 'ckb'
                      ? 'فایلی دەنگ، ڤیدیۆ یان PDF (ئارەزوومەندانە)'
                      : 'Audio Guide, Video & Monograph PDF (Optional)'}
                  </span>
                  {showExtraMedia ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {showExtraMedia && (
                  <div className="mt-4 space-y-5 pt-4 border-t border-slate-200/50 dark:border-white/10">
                    <FileUploadDropzone
                      mediaType="audio"
                      value={formData.audioUrl || ''}
                      fileName={formData.audioFileName}
                      label={locale === 'ckb' ? 'دەنگی ڕێبەری' : 'Audio Guide (.mp3)'}
                      optional={true}
                      onChange={(url, name) =>
                        setFormData((prev) => ({ ...prev, audioUrl: url, audioFileName: name }))
                      }
                    />
                    <FileUploadDropzone
                      mediaType="video"
                      value={formData.videoUrl || ''}
                      fileName={formData.videoFileName}
                      label={locale === 'ckb' ? 'ڤیدیۆی بەرهەم' : 'Video (.mp4)'}
                      optional={true}
                      onChange={(url, name) =>
                        setFormData((prev) => ({ ...prev, videoUrl: url, videoFileName: name }))
                      }
                    />
                    <FileUploadDropzone
                      mediaType="pdf"
                      value={formData.curatorialPdfUrl || ''}
                      fileName={formData.curatorialPdfFileName}
                      label={locale === 'ckb' ? 'فایلی PDF' : 'Research Monograph (.pdf)'}
                      optional={true}
                      onChange={(url, name) =>
                        setFormData((prev) => ({
                          ...prev,
                          curatorialPdfUrl: url,
                          curatorialPdfFileName: name,
                        }))
                      }
                    />
                  </div>
                )}
              </div>
            </section>

            {/* ── Card 3: 3D Preview Studio (Shown immediately when local or remote 3D model exists) ── */}
            {Boolean((localModelPreviewUrl || formData.modelUrl || '').trim().length > 0) && (
              <section className="p-5 sm:p-8 rounded-3xl bg-white dark:bg-[#121629] border border-slate-200 dark:border-white/10 shadow-lg space-y-4">
                <button
                  type="button"
                  onClick={() => setShow3DPreview((v) => !v)}
                  className="flex items-center justify-between w-full cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-gold flex items-center justify-center">
                      <Box className="w-4 h-4" />
                    </div>
                    <div className="text-start">
                      <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                        {locale === 'ckb' ? '٣. پێشبینینی 3D (ئارەزوومەندانە)' : '3. 3D Preview Studio'}
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {locale === 'ckb'
                          ? 'ڕێکخستنی قەبارە و پایەی مۆدێلەکە لە هۆڵی 3D'
                          : 'Calibrate scale and pedestal for 3D exhibition'}
                      </p>
                    </div>
                  </div>
                  {show3DPreview ? (
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                </button>

                {show3DPreview && (
                  <div className="pt-3 border-t border-slate-200/70 dark:border-white/10">
                    <ModelPreviewStudio
                      key={localModelPreviewUrl || formData.modelUrl || ''}
                      modelUrl={localModelPreviewUrl || formData.modelUrl || ''}
                      modelFileName={formData.modelFileName}
                      hasPedestal={formData.hasPedestal !== false}
                      onPedestalChange={(val) =>
                        setFormData((prev) => ({ ...prev, hasPedestal: val }))
                      }
                      modelScale={formData.modelScale || 1.0}
                      onScaleChange={(val) =>
                        setFormData((prev) => ({ ...prev, modelScale: val }))
                      }
                      locale={locale}
                    />
                  </div>
                )}
              </section>
            )}

            {submitError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-500/40 text-xs font-semibold text-rose-700 dark:text-rose-200">
                {submitError}
              </div>
            )}

            {/* ── Sticky Bottom Save Action Bar ── */}
            <div className="sticky bottom-4 z-30 p-3 sm:p-4 rounded-3xl bg-white dark:bg-[#121629] border border-slate-200 dark:border-white/15 shadow-2xl flex items-center justify-between gap-3">
              <Link
                href={adminPath('?tab=artworks')}
                className="px-4 sm:px-5 py-2.5 rounded-full text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 transition-colors"
              >
                {locale === 'ckb' ? 'پاشگەزبوونەوە' : 'Cancel'}
              </Link>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 sm:flex-initial px-6 sm:px-8 py-3 rounded-full bg-gradient-to-r from-indigo-600 to-indigo-500 dark:from-gold dark:to-amber-500 text-white dark:text-obsidian font-extrabold text-xs sm:text-sm shadow-lg hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>
                  {isSubmitting
                    ? locale === 'ckb'
                      ? 'خەریکی پاشەکەوتکردن...'
                      : 'Saving Artwork...'
                    : locale === 'ckb'
                    ? 'پاشەکەوتکردنی بەرهەم'
                    : 'Save Artwork'}
                </span>
              </button>
            </div>
          </form>

          <QuickToolAddModal
            isOpen={isQuickToolModalOpen}
            onClose={() => setIsQuickToolModalOpen(false)}
            onToolCreated={handleToolCreated}
          />

          {mode === 'edit' && targetArtwork && (
            <ArtworkQRModal
              artwork={targetArtwork}
              isOpen={showQRModal}
              onClose={() => setShowQRModal(false)}
            />
          )}
        </div>
      </AdminShell>
    </AdminAuthGuard>
  );
}
