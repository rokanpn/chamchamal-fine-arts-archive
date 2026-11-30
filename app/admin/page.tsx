'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { SafeImage } from '@/components/ui/SafeImage';
import { useArchive, AmbientTrack } from '@/context/ArchiveContext';
import { useLanguage } from '@/context/LanguageContext';
import { useAdminPath } from '@/context/AdminPathContext';
import { useResolvedAudioUrl } from '@/hooks/useResolvedAudioUrl';
import { AdminAuthGuard } from '@/components/admin/AdminAuthGuard';
import { AdminShell, AdminSectionTab } from '@/components/admin/AdminShell';
import { Artwork, getArtworkDepartment } from '@/data/artworks';
import { StudentArtist } from '@/data/students';
import { FacultyMember } from '@/types/faculty';
import { Collaborator } from '@/types/collaborators';
import { FileUploadDropzone } from '@/components/admin/FileUploadDropzone';
import {
  PlusCircle,
  Box,
  Palette,
  Search,
  Trash2,
  Eye,
  QrCode,
  Layers,
  Pencil,
  Music,
  Sparkles,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';

// Lazy-load heavy sub-panels & modals only when their tab or modal opens
const QRBatchStudio = dynamic(
  () => import('@/components/admin/QRBatchStudio').then((m) => m.QRBatchStudio),
  { ssr: false }
);
const DepartmentConfigEditor = dynamic(
  () => import('@/components/admin/DepartmentConfigEditor').then((m) => m.DepartmentConfigEditor),
  { ssr: false }
);
const ArtworkQRModal = dynamic(
  () => import('@/components/admin/ArtworkQRModal').then((m) => m.ArtworkQRModal),
  { ssr: false }
);
const QuickToolAddModal = dynamic(
  () => import('@/components/admin/QuickToolAddModal').then((m) => m.QuickToolAddModal),
  { ssr: false }
);
const StudentFormModal = dynamic(
  () => import('@/components/admin/AdminEntityModals').then((m) => m.StudentFormModal),
  { ssr: false }
);
const StaffFormModal = dynamic(
  () => import('@/components/admin/AdminEntityModals').then((m) => m.StaffFormModal),
  { ssr: false }
);
const PartnerFormModal = dynamic(
  () => import('@/components/admin/AdminEntityModals').then((m) => m.PartnerFormModal),
  { ssr: false }
);

function AdminTrackAudioPreview({ url }: { url: string }) {
  const { resolvedUrl, isLoading, error } = useResolvedAudioUrl(url);

  if (isLoading) {
    return (
      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
        Loading audio...
      </span>
    );
  }

  if (error || !resolvedUrl) {
    return <span className="text-[11px] text-rose-500 font-mono">Audio unavailable</span>;
  }

  return (
    <audio controls src={resolvedUrl} preload="metadata" className="h-8 max-w-[220px] rounded-lg" />
  );
}

const VALID_TABS: AdminSectionTab[] = [
  'overview',
  'artworks',
  'tools',
  'students',
  'faculty',
  'collaborators',
  'plaques',
  'departments',
  'settings',
];

export default function AdminDashboardPage() {
  const { adminPath } = useAdminPath();
  const {
    artworks,
    students,
    tools,
    faculty,
    collaborators,
    gallerySettings,
    updateGallerySettings,
    deleteArtwork,
    toggle3DStatus,
    deleteTool,
    addStudent,
    updateStudent,
    deleteStudent,
    addFaculty,
    updateFaculty,
    deleteFaculty,
    addCollaborator,
    updateCollaborator,
    deleteCollaborator,
  } = useArchive();
  const { locale } = useLanguage();

  const [activeTab, setActiveTab] = useState<AdminSectionTab>('overview');

  // Toast Notification state (clear Kurdish success/error feedback)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Support deep linking via ?tab=artworks, etc.
  useEffect(() => {
    try {
      const tabParam = new URLSearchParams(window.location.search).get('tab') as AdminSectionTab | null;
      if (tabParam && VALID_TABS.includes(tabParam)) {
        setActiveTab(tabParam);
      }
    } catch (_) {}
  }, []);

  // Modal States for full Add/Edit CRUD across all tabs
  const [qrTargetArtwork, setQrTargetArtwork] = useState<Artwork | null>(null);
  const [isToolModalOpen, setIsToolModalOpen] = useState(false);

  const [studentModal, setStudentModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    data?: StudentArtist | null;
  }>({ open: false, mode: 'create', data: null });

  const [staffModal, setStaffModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    data?: FacultyMember | null;
  }>({ open: false, mode: 'create', data: null });

  const [partnerModal, setPartnerModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    data?: Collaborator | null;
  }>({ open: false, mode: 'create', data: null });

  // Settings Tab State
  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newTrackUrl, setNewTrackUrl] = useState('');
  const [newTrackFileName, setNewTrackFileName] = useState('');

  // Search queries
  const [artSearchQuery, setArtSearchQuery] = useState('');
  const [selectedArtDept, setSelectedArtDept] = useState<'all' | 'painting' | 'sculpture' | 'ceramics'>('all');
  const [toolSearchQuery, setToolSearchQuery] = useState('');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [facultySearchQuery, setFacultySearchQuery] = useState('');
  const [collaboratorSearchQuery, setCollaboratorSearchQuery] = useState('');

  // Department counts (memoized)
  const deptCounts = useMemo(() => {
    let painting = 0;
    let sculpture = 0;
    let ceramics = 0;
    let models3D = 0;

    artworks.forEach((a) => {
      const dept = getArtworkDepartment(a);
      if (dept === 'sculpture') sculpture++;
      else if (dept === 'ceramics') ceramics++;
      else painting++;
      if (a.has3DModel || a.modelUrl) models3D++;
    });

    return {
      all: artworks.length,
      painting,
      sculpture,
      ceramics,
      models3D,
    };
  }, [artworks]);

  // Lazy-filtered lists: only compute work for the currently active tab
  const filteredArtworks = useMemo(() => {
    if (activeTab !== 'artworks' && activeTab !== 'overview') return [];
    const term = artSearchQuery.toLowerCase();
    return artworks.filter((art) => {
      const matchSearch =
        !term ||
        (art?.title?.ckb || '').toLowerCase().includes(term) ||
        (art?.title?.en || '').toLowerCase().includes(term) ||
        (art?.artist?.ckb || '').toLowerCase().includes(term) ||
        (art?.artist?.en || '').toLowerCase().includes(term);

      const dept = getArtworkDepartment(art);
      const matchDept = selectedArtDept === 'all' || dept === selectedArtDept || art.category === selectedArtDept;

      return matchSearch && matchDept;
    });
  }, [activeTab, artworks, artSearchQuery, selectedArtDept]);

  const filteredTools = useMemo(() => {
    if (activeTab !== 'tools') return [];
    const term = toolSearchQuery.toLowerCase();
    return tools.filter(
      (tool) =>
        (tool?.name?.ckb || '').toLowerCase().includes(term) ||
        (tool?.name?.en || '').toLowerCase().includes(term) ||
        (tool?.name?.ar || '').toLowerCase().includes(term)
    );
  }, [activeTab, tools, toolSearchQuery]);

  const filteredStudents = useMemo(() => {
    if (activeTab !== 'students') return [];
    const term = studentSearchQuery.toLowerCase();
    return students.filter(
      (s) =>
        (s?.fullName?.ckb || '').toLowerCase().includes(term) ||
        (s?.fullName?.en || '').toLowerCase().includes(term) ||
        (s?.department?.ckb || '').toLowerCase().includes(term)
    );
  }, [activeTab, students, studentSearchQuery]);

  const filteredFaculty = useMemo(() => {
    if (activeTab !== 'faculty') return [];
    const term = facultySearchQuery.toLowerCase();
    return faculty.filter(
      (f) =>
        (f?.name?.ckb || '').toLowerCase().includes(term) ||
        (f?.name?.en || '').toLowerCase().includes(term) ||
        (f?.role?.ckb || '').toLowerCase().includes(term)
    );
  }, [activeTab, faculty, facultySearchQuery]);

  const filteredCollaborators = useMemo(() => {
    if (activeTab !== 'collaborators') return [];
    const term = collaboratorSearchQuery.toLowerCase();
    return collaborators.filter(
      (c) =>
        (c?.name?.ckb || '').toLowerCase().includes(term) ||
        (c?.name?.en || '').toLowerCase().includes(term) ||
        (c?.country?.ckb || '').toLowerCase().includes(term)
    );
  }, [activeTab, collaborators, collaboratorSearchQuery]);

  const getDeptBadgeLabel = (art: Artwork) => {
    const dept = getArtworkDepartment(art);
    if (dept === 'sculpture') return locale === 'ckb' ? 'پەیکەرسازی' : 'Sculpture';
    if (dept === 'ceramics') return locale === 'ckb' ? 'سیرامیک' : 'Ceramics';
    return locale === 'ckb' ? 'شێوەکاری' : 'Painting';
  };

  const getDeptBadgeClasses = (art: Artwork) => {
    const dept = getArtworkDepartment(art);
    if (dept === 'sculpture')
      return 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-400/30';
    if (dept === 'ceramics')
      return 'bg-orange-500/15 text-orange-700 dark:text-amber-300 border-orange-400/30';
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-400/30';
  };

  const sectionTitleMap: Record<AdminSectionTab, string> = {
    overview: locale === 'ckb' ? 'پوختە و ئامارەکان' : 'Dashboard Overview',
    artworks: locale === 'ckb' ? 'بەڕێوەبردنی بەرهەمەکان' : 'Artworks Manager',
    tools: locale === 'ckb' ? 'کەرەستە و ئامرازەکان' : 'Atelier Materials',
    students: locale === 'ckb' ? 'خوێندکاران و دەرچووان' : 'Students & Alumni',
    faculty: locale === 'ckb' ? 'دەستەی کارگێڕی و مامۆستایان' : 'Staff & Faculty',
    collaborators: locale === 'ckb' ? 'هونەرمەندانی هاوبەش' : 'Partner Artists',
    plaques: locale === 'ckb' ? 'پلاتی کۆدی QR' : 'QR Plaques Studio',
    departments: locale === 'ckb' ? 'ڕێکخستنی بەشەکان' : 'Departments',
    settings: locale === 'ckb' ? 'ڕێکخستنەکانی پێشانگا' : 'Gallery Settings',
    users: locale === 'ckb' ? 'بەڕێوەبردنی بەکارهێنەران' : 'Manage Users',
  };

  const cardSurface =
    'bg-white dark:bg-[#121629] border border-slate-200 dark:border-white/10 shadow-md';

  return (
    <AdminAuthGuard>
      <AdminShell
        activeSection={activeTab}
        onSelectSection={setActiveTab}
        title={sectionTitleMap[activeTab]}
        subtitle={`${deptCounts.all} ${locale === 'ckb' ? 'بەرهەم' : 'Artworks'}`}
      >
        {/* Lightweight Toast Notification */}
        {toast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl shadow-xl border flex items-center gap-2.5 text-xs font-bold bg-white dark:bg-[#151a30] border-emerald-400/50 text-slate-900 dark:text-white">
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="space-y-6 w-full">
          {/* ── Tab 1: Overview (پوختە) ── */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className={`p-6 sm:p-8 rounded-3xl ${cardSurface} flex flex-col sm:flex-row sm:items-center justify-between gap-5`}>
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 dark:bg-gold/15 text-indigo-700 dark:text-gold text-[11px] font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{locale === 'ckb' ? 'ستۆدیۆی بەڕێوەبردنی ئەرشیف' : 'Archive Studio'}</span>
                  </span>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white font-serif">
                    {locale === 'ckb'
                      ? 'بەخێربێیت بۆ پانێڵی بەڕێوەبردن'
                      : 'Curatorial Dashboard Overview'}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl">
                    {locale === 'ckb'
                      ? 'لێرەوە بە شێوەیەکی خێرا بەرهەم، خوێندکار، ستاف و هەموو بەشەکانی مۆزەخانە بەڕێوەببە.'
                      : 'Manage artworks, students, staff, partners, and museum settings.'}
                  </p>
                </div>

                <Link
                  href={adminPath('/artworks/new')}
                  className="px-6 py-3.5 rounded-full bg-gradient-to-r from-indigo-600 to-indigo-500 dark:from-gold dark:to-amber-500 text-white dark:text-obsidian font-extrabold text-xs sm:text-sm shadow-lg hover:opacity-95 transition-opacity flex items-center justify-center gap-2 shrink-0"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>{locale === 'ckb' ? 'زیادکردنی بەرهەمی نوێ' : 'Add New Artwork'}</span>
                </Link>
              </div>

              {/* 5 Clean Core Stat Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedArtDept('all');
                    setActiveTab('artworks');
                  }}
                  className={`p-4 sm:p-5 rounded-3xl ${cardSurface} text-start hover:border-indigo-400 dark:hover:border-gold transition-colors cursor-pointer`}
                >
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span className="text-xs font-bold">
                      {locale === 'ckb' ? 'کۆی بەرهەمەکان' : 'Total Artworks'}
                    </span>
                    <Palette className="w-4 h-4 text-indigo-600 dark:text-gold" />
                  </div>
                  <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2 font-serif">
                    {deptCounts.all}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedArtDept('painting');
                    setActiveTab('artworks');
                  }}
                  className={`p-4 sm:p-5 rounded-3xl ${cardSurface} text-start hover:border-rose-400 transition-colors cursor-pointer`}
                >
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span className="text-xs font-bold">{locale === 'ckb' ? 'شێوەکاری' : 'Painting'}</span>
                    <Palette className="w-4 h-4 text-rose-500" />
                  </div>
                  <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2 font-serif">
                    {deptCounts.painting}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedArtDept('sculpture');
                    setActiveTab('artworks');
                  }}
                  className={`p-4 sm:p-5 rounded-3xl ${cardSurface} text-start hover:border-indigo-400 transition-colors cursor-pointer`}
                >
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span className="text-xs font-bold">{locale === 'ckb' ? 'پەیکەرسازی' : 'Sculpture'}</span>
                    <Box className="w-4 h-4 text-indigo-500" />
                  </div>
                  <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2 font-serif">
                    {deptCounts.sculpture}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedArtDept('ceramics');
                    setActiveTab('artworks');
                  }}
                  className={`p-4 sm:p-5 rounded-3xl ${cardSurface} text-start hover:border-orange-400 transition-colors cursor-pointer`}
                >
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span className="text-xs font-bold">{locale === 'ckb' ? 'سیرامیک' : 'Ceramics'}</span>
                    <Layers className="w-4 h-4 text-orange-500" />
                  </div>
                  <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2 font-serif">
                    {deptCounts.ceramics}
                  </p>
                </button>

                <div className={`p-4 sm:p-5 rounded-3xl ${cardSurface} text-start col-span-2 sm:col-span-1`}>
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span className="text-xs font-bold">{locale === 'ckb' ? 'مۆدێلی 3D' : '3D Models'}</span>
                    <Box className="w-4 h-4 text-amber-500 dark:text-gold" />
                  </div>
                  <p className="text-3xl font-extrabold text-amber-600 dark:text-gold mt-2 font-serif">
                    {deptCounts.models3D}
                  </p>
                </div>
              </div>

              {/* Recent Artworks Preview */}
              <div className={`p-5 sm:p-6 rounded-3xl ${cardSurface} space-y-4`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                    {locale === 'ckb' ? 'نوێترین بەرهەمەکان' : 'Recent Artworks'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('artworks')}
                    className="text-xs font-bold text-indigo-600 dark:text-gold flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <span>{locale === 'ckb' ? 'بینینی هەمووی' : 'View All'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {artworks.slice(0, 6).map((art) => (
                    <Link
                      key={art.id}
                      href={adminPath(`/artworks/${art.slug}/edit`)}
                      className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200/70 dark:border-white/10 hover:border-indigo-400 dark:hover:border-gold/50 transition-colors"
                    >
                      <div className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-slate-200 dark:bg-black">
                        <SafeImage src={art.imageUrl} alt={art.title.en} fill className="object-cover" />
                      </div>
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {art?.title?.[locale] || art?.title?.ckb || art?.title?.en || ''}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {art?.artist?.[locale] || art?.artist?.ckb || art?.artist?.en || ''}
                        </span>
                        <span
                          className={`mt-1 w-fit px-2 py-0.5 rounded-full text-[9px] font-bold border ${getDeptBadgeClasses(
                            art
                          )}`}
                        >
                          {getDeptBadgeLabel(art)}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── Tab 2: Artworks Manager (بەرهەمەکان) ── */}
          {activeTab === 'artworks' && (
            <div className="space-y-5">
              <div className={`p-4 sm:p-5 rounded-3xl ${cardSurface} flex flex-col gap-4`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <input
                      type="text"
                      value={artSearchQuery}
                      onChange={(e) => setArtSearchQuery(e.target.value)}
                      placeholder={
                        locale === 'ckb'
                          ? 'گەڕان بەپێی ناوی بەرهەم یان هونەرمەند...'
                          : 'Search artworks or artists...'
                      }
                      className="w-full ps-10 pe-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
                    />
                    <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
                  </div>

                  <Link
                    href={adminPath('/artworks/new')}
                    className="px-4 py-2.5 rounded-full bg-indigo-600 dark:bg-gold text-white dark:text-obsidian font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shrink-0"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>{locale === 'ckb' ? 'زیادکردنی بەرهەم' : 'Add Artwork'}</span>
                  </Link>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: 'all', label: locale === 'ckb' ? 'هەمووی' : 'All', count: deptCounts.all },
                      {
                        id: 'painting',
                        label: locale === 'ckb' ? 'شێوەکاری' : 'Painting',
                        count: deptCounts.painting,
                      },
                      {
                        id: 'sculpture',
                        label: locale === 'ckb' ? 'پەیکەرسازی' : 'Sculpture',
                        count: deptCounts.sculpture,
                      },
                      {
                        id: 'ceramics',
                        label: locale === 'ckb' ? 'سیرامیک' : 'Ceramics',
                        count: deptCounts.ceramics,
                      },
                    ] as const
                  ).map((dept) => {
                    const active = selectedArtDept === dept.id;
                    return (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => setSelectedArtDept(dept.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-indigo-600 dark:bg-gold text-white dark:text-obsidian shadow-sm'
                            : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                        }`}
                      >
                        <span>{dept.label}</span>
                        <span className="text-[10px] opacity-80 font-mono">({dept.count})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredArtworks.map((art) => (
                  <div
                    key={art.id}
                    className={`rounded-3xl ${cardSurface} overflow-hidden flex flex-col justify-between transition-colors hover:border-indigo-400/60 dark:hover:border-gold/40`}
                  >
                    <div>
                      <div className="relative h-44 w-full bg-slate-100 dark:bg-black/60">
                        <SafeImage src={art.imageUrl} alt={art.title.en} fill className="object-cover" />
                        <div className="absolute top-3 start-3 flex items-center gap-1.5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold border bg-white/95 dark:bg-black/80 ${getDeptBadgeClasses(
                              art
                            )}`}
                          >
                            {getDeptBadgeLabel(art)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            toggle3DStatus(art.id);
                            showToast(
                              locale === 'ckb' ? 'دۆخی 3D نوێکرایەوە' : 'Updated 3D status'
                            );
                          }}
                          className={`absolute top-3 end-3 px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 border cursor-pointer ${
                            art.has3DModel
                              ? 'bg-amber-500 text-white border-amber-300'
                              : 'bg-black/75 text-white/85 border-white/20'
                          }`}
                        >
                          <Box className="w-3 h-3" />
                          <span>{art.has3DModel ? '3D' : '2D'}</span>
                        </button>
                      </div>

                      <div className="p-4 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                            {art?.title?.[locale] || art?.title?.ckb || art?.title?.en || ''}
                          </h3>
                          <span className="text-[11px] font-mono text-slate-500 dark:text-gold shrink-0">
                            {art.year}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {art?.artist?.[locale] || art?.artist?.ckb || art?.artist?.en || ''}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 py-3 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2 bg-slate-50 dark:bg-black/25">
                      <Link
                        href={adminPath(`/artworks/${art.slug}/edit`)}
                        className="px-3.5 py-1.5 rounded-full bg-indigo-50 dark:bg-gold/15 text-indigo-700 dark:text-gold text-xs font-bold flex items-center gap-1.5 hover:bg-indigo-100 dark:hover:bg-gold/25 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{locale === 'ckb' ? 'دەستکاری' : 'Edit'}</span>
                      </Link>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setQrTargetArtwork(art)}
                          className="p-2 rounded-xl text-slate-500 dark:text-gold hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          title="QR Code"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <Link
                          href={`/artworks/${art.slug}`}
                          className="p-2 rounded-xl text-slate-500 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
                          title="View Artwork"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              confirm(
                                locale === 'ckb'
                                  ? 'دڵنیایت لە سڕینەوەی ئەم بەرهەمە؟'
                                  : 'Delete this artwork?'
                              )
                            ) {
                              deleteArtwork(art.id);
                              showToast(
                                locale === 'ckb'
                                  ? 'بەرهەمەکە بە سەرکەوتوویی سڕایەوە'
                                  : 'Artwork deleted'
                              );
                            }
                          }}
                          className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Tab 3: Tools / Materials (کەرەستەکان) ── */}
          {activeTab === 'tools' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-3xl ${cardSurface} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                <div className="relative flex-1 max-w-md">
                  <input
                    type="text"
                    value={toolSearchQuery}
                    onChange={(e) => setToolSearchQuery(e.target.value)}
                    placeholder={locale === 'ckb' ? 'گەڕان لە کەرەستەکان...' : 'Search materials...'}
                    className="w-full ps-10 pe-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none"
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
                </div>
                <button
                  type="button"
                  onClick={() => setIsToolModalOpen(true)}
                  className="px-4 py-2.5 rounded-full bg-indigo-600 dark:bg-gold text-white dark:text-obsidian font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>{locale === 'ckb' ? '+ زیادکردنی کەرەستە' : '+ Add Material'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredTools.map((tool) => (
                  <div
                    key={tool.id}
                    className={`p-4 rounded-2xl ${cardSurface} flex items-center justify-between gap-3`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0">
                        <SafeImage src={tool.imageUrl} alt={tool.name.en} fill className="object-cover" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {tool?.name?.[locale] || tool?.name?.ckb || tool?.name?.en || ''}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {tool?.categoryLabel?.[locale] || tool?.categoryLabel?.ckb || ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Link
                        href={adminPath(`/tools/${tool.slug}/edit`)}
                        className="p-2 rounded-xl text-indigo-600 dark:text-gold hover:bg-slate-100 dark:hover:bg-white/10"
                        title={locale === 'ckb' ? 'دەستکاری' : 'Edit'}
                      >
                        <Pencil className="w-4 h-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete "${tool.name.en}"?`)) {
                            deleteTool(tool.id);
                            showToast(locale === 'ckb' ? 'کەرەستەکە سڕایەوە' : 'Material removed');
                          }
                        }}
                        className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Tab 4: Students (خوێندکاران) ── */}
          {activeTab === 'students' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-3xl ${cardSurface} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                <div className="relative flex-1 max-w-md">
                  <input
                    type="text"
                    value={studentSearchQuery}
                    onChange={(e) => setStudentSearchQuery(e.target.value)}
                    placeholder={locale === 'ckb' ? 'گەڕان لە خوێندکاران...' : 'Search students...'}
                    className="w-full ps-10 pe-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none"
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
                </div>
                <button
                  type="button"
                  onClick={() => setStudentModal({ open: true, mode: 'create', data: null })}
                  className="px-4 py-2.5 rounded-full bg-indigo-600 dark:bg-gold text-white dark:text-obsidian font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>{locale === 'ckb' ? '+ زیادکردنی خوێندکار' : '+ Add Student'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredStudents.map((student) => (
                  <div
                    key={student.id}
                    className={`p-4 rounded-2xl ${cardSurface} flex items-center justify-between gap-3`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-12 h-12 rounded-full overflow-hidden shrink-0 border border-indigo-300 dark:border-gold/40">
                        <SafeImage
                          src={student.avatarUrl}
                          alt={student.fullName.en}
                          fill
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {student?.fullName?.[locale] || student?.fullName?.ckb || student?.fullName?.en || ''}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {student?.department?.[locale] || ''} • {student.graduationYear}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setStudentModal({ open: true, mode: 'edit', data: student })
                        }
                        className="p-2 rounded-xl text-indigo-600 dark:text-gold hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                        title={locale === 'ckb' ? 'دەستکاری' : 'Edit'}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            confirm(
                              locale === 'ckb'
                                ? `دڵنیایت لە سڕینەوەی خوێندکار (${student.fullName.ckb})؟`
                                : `Remove "${student.fullName.en}"?`
                            )
                          ) {
                            deleteStudent(student.id);
                            showToast(locale === 'ckb' ? 'خوێندکارەکە سڕایەوە' : 'Student deleted');
                          }
                        }}
                        className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title={locale === 'ckb' ? 'سڕینەوە' : 'Delete'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Tab 5: Administration Staff / Faculty (دەستەی کارگێڕی) ── */}
          {activeTab === 'faculty' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-3xl ${cardSurface} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                <div className="relative flex-1 max-w-md">
                  <input
                    type="text"
                    value={facultySearchQuery}
                    onChange={(e) => setFacultySearchQuery(e.target.value)}
                    placeholder={locale === 'ckb' ? 'گەڕان لە مامۆستایان...' : 'Search staff...'}
                    className="w-full ps-10 pe-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none"
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
                </div>
                <button
                  type="button"
                  onClick={() => setStaffModal({ open: true, mode: 'create', data: null })}
                  className="px-4 py-2.5 rounded-full bg-indigo-600 dark:bg-gold text-white dark:text-obsidian font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>{locale === 'ckb' ? '+ زیادکردنی مامۆستا / کارگێڕ' : '+ Add Staff'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredFaculty.map((member) => (
                  <div
                    key={member.id}
                    className={`p-4 rounded-2xl ${cardSurface} flex items-center justify-between gap-3`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0">
                        <SafeImage src={member.avatarUrl} alt={member.name.en} fill className="object-cover" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {member?.name?.[locale] || member?.name?.ckb || member?.name?.en || ''}
                        </h3>
                        <p className="text-[11px] text-indigo-600 dark:text-gold truncate">
                          {member?.role?.[locale] || member?.role?.ckb || ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setStaffModal({ open: true, mode: 'edit', data: member })}
                        className="p-2 rounded-xl text-indigo-600 dark:text-gold hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                        title={locale === 'ckb' ? 'دەستکاری' : 'Edit'}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            confirm(
                              locale === 'ckb'
                                ? `دڵنیایت لە سڕینەوەی (${member.name.ckb})؟`
                                : `Remove "${member.name.en}"?`
                            )
                          ) {
                            deleteFaculty(member.id);
                            showToast(locale === 'ckb' ? 'ئەندامەکە سڕایەوە' : 'Staff deleted');
                          }
                        }}
                        className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title={locale === 'ckb' ? 'سڕینەوە' : 'Delete'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Tab 6: Collaborators / Partners (هاوبەشەکان) ── */}
          {activeTab === 'collaborators' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-3xl ${cardSurface} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                <div className="relative flex-1 max-w-md">
                  <input
                    type="text"
                    value={collaboratorSearchQuery}
                    onChange={(e) => setCollaboratorSearchQuery(e.target.value)}
                    placeholder={locale === 'ckb' ? 'گەڕان لە هاوبەشەکان...' : 'Search collaborators...'}
                    className="w-full ps-10 pe-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none"
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
                </div>
                <button
                  type="button"
                  onClick={() => setPartnerModal({ open: true, mode: 'create', data: null })}
                  className="px-4 py-2.5 rounded-full bg-indigo-600 dark:bg-gold text-white dark:text-obsidian font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>{locale === 'ckb' ? '+ زیادکردنی هاوبەش' : '+ Add Partner'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredCollaborators.map((collab) => (
                  <div
                    key={collab.id}
                    className={`p-4 rounded-2xl ${cardSurface} flex items-center justify-between gap-3`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0">
                        <SafeImage src={collab.avatarUrl} alt={collab.name.en} fill className="object-cover" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {collab?.name?.[locale] || collab?.name?.ckb || collab?.name?.en || ''}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {collab?.artistTitle?.[locale] || collab?.country?.[locale] || ''} • {collab.collaborationYear}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPartnerModal({ open: true, mode: 'edit', data: collab })
                        }
                        className="p-2 rounded-xl text-indigo-600 dark:text-gold hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                        title={locale === 'ckb' ? 'دەستکاری' : 'Edit'}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            confirm(
                              locale === 'ckb'
                                ? `دڵنیایت لە سڕینەوەی (${collab.name.ckb})؟`
                                : `Remove "${collab.name.en}"?`
                            )
                          ) {
                            deleteCollaborator(collab.id);
                            showToast(locale === 'ckb' ? 'هاوبەشەکە سڕایەوە' : 'Partner deleted');
                          }
                        }}
                        className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title={locale === 'ckb' ? 'سڕینەوە' : 'Delete'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Tab 7: QR Plaques ── */}
          {activeTab === 'plaques' && <QRBatchStudio artworks={artworks} onNotify={showToast} />}

          {/* ── Tab 8: Departments Config ── */}
          {activeTab === 'departments' && <DepartmentConfigEditor onNotify={showToast} />}

          {/* ── Tab 9: Gallery Settings (Ambient Tracks) ── */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div className={`p-6 rounded-3xl ${cardSurface} space-y-5`}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/15 dark:bg-gold/15 text-indigo-600 dark:text-gold flex items-center justify-center">
                    <Music className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                      {locale === 'ckb' ? 'مۆسیقای باکگراوندی هۆڵی 3D' : '3D Gallery Ambient Audio'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {locale === 'ckb'
                        ? 'زیادکردن و بەڕێوەبردنی تراکە دەنگییەکانی ناو پێشانگا'
                        : 'Upload ambient tracks for the 3D Virtual Tour'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                  <FileUploadDropzone
                    mediaType="audio"
                    value={newTrackUrl}
                    fileName={newTrackFileName}
                    label={locale === 'ckb' ? 'فایلی دەنگ' : 'Audio File'}
                    onChange={(url, name) => {
                      setNewTrackUrl(url);
                      if (name) {
                        setNewTrackFileName(name);
                        if (!newTrackTitle) setNewTrackTitle(name.replace(/\.[^/.]+$/, ''));
                      }
                    }}
                  />

                  <div className="space-y-4 p-5 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                        {locale === 'ckb' ? 'ناوی تراک' : 'Track Title'}
                      </label>
                      <input
                        type="text"
                        value={newTrackTitle}
                        onChange={(e) => setNewTrackTitle(e.target.value)}
                        placeholder={
                          locale === 'ckb' ? 'نموونە: ئاوازی کلاسیکی کوردی' : 'Track title...'
                        }
                        className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!newTrackUrl.trim()}
                      onClick={() => {
                        if (!newTrackUrl.trim()) {
                          showToast(
                            locale === 'ckb' ? 'سەرەتا فایلی دەنگی هەڵبژێرە!' : 'Upload audio first!',
                            'error'
                          );
                          return;
                        }
                        const title =
                          newTrackTitle.trim() ||
                          newTrackFileName.replace(/\.[^/.]+$/, '') ||
                          `Ambient Track #${(gallerySettings?.ambientTracks?.length || 0) + 1}`;
                        const newTrack: AmbientTrack = {
                          id: `track-${Date.now()}`,
                          title,
                          url: newTrackUrl.trim(),
                        };
                        updateGallerySettings({
                          ambientTracks: [...(gallerySettings?.ambientTracks || []), newTrack],
                        });
                        setNewTrackTitle('');
                        setNewTrackUrl('');
                        setNewTrackFileName('');
                        showToast(
                          locale === 'ckb'
                            ? 'تراکە دەنگییەکە بە سەرکەوتوویی زیادکرا!'
                            : 'Track added to playlist!'
                        );
                      }}
                      className="w-full py-3 rounded-full bg-indigo-600 dark:bg-gold text-white dark:text-obsidian font-bold text-xs disabled:opacity-40 cursor-pointer"
                    >
                      {locale === 'ckb' ? 'زیادکردن بۆ پێڕست' : 'Add to Playlist'}
                    </button>
                  </div>
                </div>

                {gallerySettings?.ambientTracks?.length > 0 && (
                  <div className="divide-y divide-slate-200/70 dark:divide-white/10 pt-3">
                    {gallerySettings.ambientTracks.map((track, idx) => (
                      <div
                        key={track.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-indigo-500/10 dark:bg-gold/15 text-indigo-600 dark:text-gold text-xs font-mono font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {track.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <AdminTrackAudioPreview url={track.url} />
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Delete "${track.title}"?`)) {
                                updateGallerySettings({
                                  ambientTracks: gallerySettings.ambientTracks.filter(
                                    (t) => t.id !== track.id
                                  ),
                                });
                                showToast(
                                  locale === 'ckb' ? 'تراکەکە سڕایەوە' : 'Track removed'
                                );
                              }
                            }}
                            className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Lazy-Loaded Modals (Only mounted when opened) */}
        {qrTargetArtwork && (
          <ArtworkQRModal
            artwork={qrTargetArtwork}
            isOpen={true}
            onClose={() => setQrTargetArtwork(null)}
          />
        )}

        {isToolModalOpen && (
          <QuickToolAddModal
            isOpen={true}
            onClose={() => setIsToolModalOpen(false)}
            onToolCreated={() => {
              showToast(locale === 'ckb' ? 'کەرەستە نوێیەکە زیادکرا!' : 'Material added!');
            }}
          />
        )}

        {studentModal.open && (
          <StudentFormModal
            isOpen={true}
            mode={studentModal.mode}
            student={studentModal.data}
            onClose={() => setStudentModal({ open: false, mode: 'create', data: null })}
            onSave={(data) => {
              if (studentModal.mode === 'edit') {
                updateStudent(data.id, data);
                showToast(
                  locale === 'ckb'
                    ? 'زانیاری خوێندکار نوێکرایەوە!'
                    : 'Student updated!'
                );
              } else {
                addStudent(data);
                showToast(
                  locale === 'ckb'
                    ? 'خوێندکارە نوێیەکە زیادکرا!'
                    : 'Student added!'
                );
              }
            }}
          />
        )}

        {staffModal.open && (
          <StaffFormModal
            isOpen={true}
            mode={staffModal.mode}
            member={staffModal.data}
            onClose={() => setStaffModal({ open: false, mode: 'create', data: null })}
            onSave={(data) => {
              if (staffModal.mode === 'edit') {
                updateFaculty(data.id, data);
                showToast(
                  locale === 'ckb'
                    ? 'زانیاری ئەندامی کارگێڕی نوێکرایەوە!'
                    : 'Staff updated!'
                );
              } else {
                addFaculty(data);
                showToast(
                  locale === 'ckb'
                    ? 'ئەندامی نوێی کارگێڕی زیادکرا!'
                    : 'Staff added!'
                );
              }
            }}
          />
        )}

        {partnerModal.open && (
          <PartnerFormModal
            isOpen={true}
            mode={partnerModal.mode}
            partner={partnerModal.data}
            onClose={() => setPartnerModal({ open: false, mode: 'create', data: null })}
            onSave={(data) => {
              if (partnerModal.mode === 'edit') {
                updateCollaborator(data.id, data);
                showToast(
                  locale === 'ckb'
                    ? 'زانیاری هونەرمەندی هاوبەش نوێکرایەوە!'
                    : 'Partner updated!'
                );
              } else {
                addCollaborator(data);
                showToast(
                  locale === 'ckb'
                    ? 'هونەرمەندی هاوبەش زیادکرا!'
                    : 'Partner added!'
                );
              }
            }}
          />
        )}
      </AdminShell>
    </AdminAuthGuard>
  );
}
