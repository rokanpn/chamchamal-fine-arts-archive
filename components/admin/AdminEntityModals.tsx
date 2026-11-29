'use client';

import React, { useState, useEffect, useId } from 'react';
import { StudentArtist } from '@/data/students';
import { FacultyMember } from '@/types/faculty';
import { Collaborator, CollaborationType } from '@/types/collaborators';
import { useLanguage } from '@/context/LanguageContext';
import { FileUploadDropzone } from './FileUploadDropzone';
import { X, Save, Loader2, GraduationCap, Building2, Globe } from 'lucide-react';

const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=400&q=80',
];

function slugifyId(text: string, prefix: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 28);
  return `${prefix}-${base || 'entry'}-${Date.now().toString().slice(-4)}`;
}

/**
 * Shared 3-part scrollable modal container for Admin entity forms:
 * Sticky Header + Internally Scrollable Form Body + Sticky Footer.
 */
function AdminModalShell({
  title,
  icon,
  isRTL,
  isSaving,
  saveLabel,
  cancelLabel,
  formId,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  isRTL: boolean;
  isSaving: boolean;
  saveLabel: string;
  cancelLabel: string;
  formId: string;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      dir={isRTL ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden rounded-2xl bg-white dark:bg-[#121629] border border-slate-200 dark:border-white/15 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <header className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 dark:bg-gold/15 text-indigo-600 dark:text-gold flex items-center justify-center shrink-0">
              {icon}
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Internally Scrollable Form Body */}
        <form
          id={formId}
          onSubmit={onSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4"
        >
          {children}
        </form>

        {/* Sticky Footer */}
        <footer className="shrink-0 border-t border-slate-200 dark:border-white/10 p-4 flex items-center justify-end gap-3 bg-slate-50 dark:bg-[#0d1122]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-full text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-200/80 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            form={formId}
            disabled={isSaving}
            className="px-6 py-2.5 rounded-full bg-indigo-600 dark:bg-gold text-white dark:text-obsidian font-extrabold text-xs flex items-center gap-1.5 shadow-md hover:opacity-95 disabled:opacity-50 transition-opacity cursor-pointer"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{saveLabel}</span>
          </button>
        </footer>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 1. Students Add / Edit Modal
// ─────────────────────────────────────────────────────────────
export function StudentFormModal({
  isOpen,
  mode,
  student,
  onClose,
  onSave,
}: {
  isOpen: boolean;
  mode: 'create' | 'edit';
  student?: StudentArtist | null;
  onClose: () => void;
  onSave: (data: StudentArtist) => Promise<void> | void;
}) {
  const { locale, isRTL } = useLanguage();
  const formId = useId();
  const [nameCkb, setNameCkb] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [departmentKey, setDepartmentKey] = useState<'painting' | 'sculpture' | 'ceramics'>('painting');
  const [graduationYear, setGraduationYear] = useState<number>(new Date().getFullYear());
  const [bioCkb, setBioCkb] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(PRESET_AVATARS[0]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'edit' && student) {
      setNameCkb(student.fullName?.ckb || student.fullName?.en || '');
      setNameEn(student.fullName?.en || '');
      const deptStr = `${student.department?.en || ''} ${student.department?.ckb || ''}`.toLowerCase();
      setDepartmentKey(
        deptStr.includes('ceramic') || deptStr.includes('سیرامیک')
          ? 'ceramics'
          : deptStr.includes('sculpt') || deptStr.includes('پەیکەر')
          ? 'sculpture'
          : 'painting'
      );
      setGraduationYear(student.graduationYear || new Date().getFullYear());
      setBioCkb(student.bio?.ckb || student.bio?.en || '');
      setAvatarUrl(student.avatarUrl || PRESET_AVATARS[0]);
    } else {
      setNameCkb('');
      setNameEn('');
      setDepartmentKey('painting');
      setGraduationYear(new Date().getFullYear());
      setBioCkb('');
      setAvatarUrl(PRESET_AVATARS[0]);
    }
  }, [isOpen, mode, student]);

  if (!isOpen) return null;

  const deptMap = {
    painting: { ckb: 'شێوەکاری', ar: 'الرسم التشكيلي', en: 'Painting Department' },
    sculpture: { ckb: 'پەیکەرسازی', ar: 'قسم النحت', en: 'Sculpture Department' },
    ceramics: { ckb: 'سیرامیک', ar: 'قسم السيراميك', en: 'Ceramics Department' },
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameCkb.trim()) return;
    setIsSaving(true);
    try {
      const id = mode === 'edit' && student ? student.id : slugifyId(nameEn || nameCkb, 'stu');
      const deptObj = deptMap[departmentKey];
      const gradYear = Number(graduationYear) || new Date().getFullYear();
      const payload: StudentArtist = {
        id,
        slug: mode === 'edit' && student ? student.slug : id,
        fullName: {
          ckb: nameCkb.trim(),
          ar: student?.fullName?.ar || nameCkb.trim(),
          en: nameEn.trim() || student?.fullName?.en || nameCkb.trim(),
        },
        department: deptObj,
        graduationYear: gradYear,
        cohort: { ckb: `خولی ${gradYear}`, ar: `دفعة ${gradYear}`, en: `Class of ${gradYear}` },
        avatarUrl: avatarUrl || PRESET_AVATARS[0],
        bio: {
          ckb: bioCkb.trim() || 'خوێندکاری بەشی هونەر لە پەیمانگەی هونەرە جوانەکانی چەمچەماڵ.',
          ar: student?.bio?.ar || bioCkb.trim() || 'طالب في معهد الفنون الجميلة في جمجمال.',
          en: student?.bio?.en || bioCkb.trim() || 'Student artist at Chamchamal Fine Arts Institute.',
        },
        statement: student?.statement || { ckb: '', ar: '', en: '' },
        awards: student?.awards || [],
        contactLinks: student?.contactLinks || [],
        artworkSlugs: student?.artworkSlugs || [],
        email: student?.email || '',
        studioLocation: student?.studioLocation || { ckb: 'چەمچەماڵ', ar: 'جمجمال', en: 'Chamchamal' },
        disciplines: student?.disciplines || [deptObj],
      };
      await onSave(payload);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AdminModalShell
      formId={formId}
      title={
        mode === 'edit'
          ? locale === 'ckb' ? 'دەستکاریکردنی خوێندکار' : 'Edit Student'
          : locale === 'ckb' ? 'زیادکردنی خوێندکاری نوێ' : 'Add New Student'
      }
      icon={<GraduationCap className="w-5 h-5" />}
      isRTL={isRTL}
      isSaving={isSaving}
      saveLabel={locale === 'ckb' ? 'پاشەکەوتکردن' : 'Save'}
      cancelLabel={locale === 'ckb' ? 'پاشگەزبوونەوە' : 'Cancel'}
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
            {locale === 'ckb' ? 'ناوی تەواو (کوردی) *' : 'Full Name (Kurdish) *'}
          </label>
          <input
            type="text"
            required
            value={nameCkb}
            onChange={(e) => setNameCkb(e.target.value)}
            placeholder="ناوی خوێندکار..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
            {locale === 'ckb' ? 'ناو بە ئینگلیزی (ئارەزوومەندانە)' : 'Name (English)'}
          </label>
          <input
            type="text"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="Optional English name"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
            {locale === 'ckb' ? 'بەشی خوێندن' : 'Department'}
          </label>
          <select
            value={departmentKey}
            onChange={(e) => setDepartmentKey(e.target.value as any)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none"
          >
            <option value="painting">شێوەکاری (Painting)</option>
            <option value="sculpture">پەیکەرسازی (Sculpture)</option>
            <option value="ceramics">سیرامیک (Ceramics)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
            {locale === 'ckb' ? 'ساڵی دەرچوون' : 'Graduation Year'}
          </label>
          <input
            type="number"
            value={graduationYear}
            onChange={(e) => setGraduationYear(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs font-mono text-slate-900 dark:text-white outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
          {locale === 'ckb' ? 'کورتە ژیاننامە و ئەزموون' : 'Bio'}
        </label>
        <textarea
          rows={2}
          value={bioCkb}
          onChange={(e) => setBioCkb(e.target.value)}
          placeholder="کورتەیەک لەسەر خوێندکار..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none"
        />
      </div>

      <FileUploadDropzone
        mediaType="image"
        compact={true}
        value={avatarUrl}
        label={locale === 'ckb' ? 'وێنەی پرۆفایل' : 'Profile Photo'}
        optional={true}
        presets={PRESET_AVATARS.map((url, idx) => ({ label: `نموونە ${idx + 1}`, url }))}
        onChange={(url) => setAvatarUrl(url)}
      />
    </AdminModalShell>
  );
}

// ─────────────────────────────────────────────────────────────
// 2. Administration Staff / Faculty Add / Edit Modal
// ─────────────────────────────────────────────────────────────
export function StaffFormModal({
  isOpen,
  mode,
  member,
  onClose,
  onSave,
}: {
  isOpen: boolean;
  mode: 'create' | 'edit';
  member?: FacultyMember | null;
  onClose: () => void;
  onSave: (data: FacultyMember) => Promise<void> | void;
}) {
  const { locale, isRTL } = useLanguage();
  const formId = useId();
  const [nameCkb, setNameCkb] = useState('');
  const [roleCkb, setRoleCkb] = useState('');
  const [departmentKey, setDepartmentKey] = useState('general');
  const [bioCkb, setBioCkb] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(PRESET_AVATARS[2]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'edit' && member) {
      setNameCkb(member.name?.ckb || member.name?.en || '');
      setRoleCkb(member.role?.ckb || member.role?.en || '');
      const d = `${member.department?.en || ''} ${member.department?.ckb || ''}`.toLowerCase();
      setDepartmentKey(
        d.includes('ceramic') || d.includes('سیرامیک')
          ? 'ceramics'
          : d.includes('sculpt') || d.includes('پەیکەر')
          ? 'sculpture'
          : d.includes('paint') || d.includes('شێوەکاری')
          ? 'painting'
          : 'general'
      );
      setBioCkb(member.bio?.ckb || member.bio?.en || '');
      setContactEmail(member.contactEmail || '');
      setAvatarUrl(member.avatarUrl || PRESET_AVATARS[2]);
    } else {
      setNameCkb('');
      setRoleCkb('');
      setDepartmentKey('general');
      setBioCkb('');
      setContactEmail('');
      setAvatarUrl(PRESET_AVATARS[2]);
    }
  }, [isOpen, mode, member]);

  if (!isOpen) return null;

  const deptLabels: Record<string, { ckb: string; ar: string; en: string }> = {
    general: { ckb: 'کارگێڕی گشتی', ar: 'الإدارة العامة', en: 'Institute Administration' },
    painting: { ckb: 'شێوەکاری', ar: 'قسم الرسم', en: 'Painting Department' },
    sculpture: { ckb: 'پەیکەرسازی', ar: 'قسم النحت', en: 'Sculpture Department' },
    ceramics: { ckb: 'سیرامیک', ar: 'قسم السيراميك', en: 'Ceramics Department' },
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameCkb.trim()) return;
    setIsSaving(true);
    try {
      const id = mode === 'edit' && member ? member.id : slugifyId(nameCkb, 'fac');
      const payload: FacultyMember = {
        id,
        slug: mode === 'edit' && member ? member.slug : id,
        name: {
          ckb: nameCkb.trim(),
          ar: member?.name?.ar || nameCkb.trim(),
          en: member?.name?.en || nameCkb.trim(),
        },
        role: {
          ckb: roleCkb.trim() || 'مامۆستا و سەرپەرشتیار',
          ar: member?.role?.ar || roleCkb.trim() || 'أستاذ',
          en: member?.role?.en || roleCkb.trim() || 'Faculty Member',
        },
        department: deptLabels[departmentKey] || deptLabels.general,
        bio: {
          ckb: bioCkb.trim() || 'ئەندامی دەستەی کارگێڕی و وانەبێژ لە پەیمانگەی هونەرە جوانەکان.',
          ar: member?.bio?.ar || bioCkb.trim() || 'عضو الهيئة التدريسية.',
          en: member?.bio?.en || bioCkb.trim() || 'Faculty & Leadership Member.',
        },
        avatarUrl: avatarUrl || PRESET_AVATARS[2],
        academicDegrees: member?.academicDegrees || [],
        contactEmail: contactEmail.trim() || 'info@chamchamal-art.edu',
        officeLocation: member?.officeLocation || { ckb: 'پەیمانگە', ar: 'المعهد', en: 'Main Campus' },
        order: member?.order ?? 10,
      };
      await onSave(payload);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AdminModalShell
      formId={formId}
      title={
        mode === 'edit'
          ? locale === 'ckb' ? 'دەستکاریکردنی ئەندامی کارگێڕی' : 'Edit Staff Member'
          : locale === 'ckb' ? 'زیادکردنی مامۆستا / کارگێڕ' : 'Add Staff Member'
      }
      icon={<Building2 className="w-5 h-5" />}
      isRTL={isRTL}
      isSaving={isSaving}
      saveLabel={locale === 'ckb' ? 'پاشەکەوتکردن' : 'Save'}
      cancelLabel={locale === 'ckb' ? 'پاشگەزبوونەوە' : 'Cancel'}
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
            {locale === 'ckb' ? 'ناوی تەواو *' : 'Full Name *'}
          </label>
          <input
            type="text"
            required
            value={nameCkb}
            onChange={(e) => setNameCkb(e.target.value)}
            placeholder="ناوی مامۆستا یان سەرپەرشتیار..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
            {locale === 'ckb' ? 'پۆست یان ناونیشانی کار *' : 'Role / Title *'}
          </label>
          <input
            type="text"
            required
            value={roleCkb}
            onChange={(e) => setRoleCkb(e.target.value)}
            placeholder="نموونە: ڕاگر / سەرۆکی بەش / مامۆستا"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
            {locale === 'ckb' ? 'بەش' : 'Department'}
          </label>
          <select
            value={departmentKey}
            onChange={(e) => setDepartmentKey(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none"
          >
            <option value="general">کارگێڕی گشتی</option>
            <option value="painting">بەشی شێوەکاری</option>
            <option value="sculpture">بەشی پەیکەرسازی</option>
            <option value="ceramics">بەشی سیرامیک</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
            {locale === 'ckb' ? 'ئیمەیڵی فەرمی' : 'Contact Email'}
          </label>
          <input
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="name@chamchamal-art.edu"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
          {locale === 'ckb' ? 'ژیاننامە و پاشخانی ئەکادیمی' : 'Bio'}
        </label>
        <textarea
          rows={2}
          value={bioCkb}
          onChange={(e) => setBioCkb(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none"
        />
      </div>

      <FileUploadDropzone
        mediaType="image"
        compact={true}
        value={avatarUrl}
        label={locale === 'ckb' ? 'وێنەی کەسی' : 'Photo'}
        optional={true}
        presets={PRESET_AVATARS.map((url, idx) => ({ label: `نموونە ${idx + 1}`, url }))}
        onChange={(url) => setAvatarUrl(url)}
      />
    </AdminModalShell>
  );
}

// ─────────────────────────────────────────────────────────────
// 3. Partner Artists / Collaborators Add / Edit Modal
// ─────────────────────────────────────────────────────────────
export function PartnerFormModal({
  isOpen,
  mode,
  partner,
  onClose,
  onSave,
}: {
  isOpen: boolean;
  mode: 'create' | 'edit';
  partner?: Collaborator | null;
  onClose: () => void;
  onSave: (data: Collaborator) => Promise<void> | void;
}) {
  const { locale, isRTL } = useLanguage();
  const formId = useId();
  const [nameCkb, setNameCkb] = useState('');
  const [specialtyCkb, setSpecialtyCkb] = useState('');
  const [countryCkb, setCountryCkb] = useState('کوردستان');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [collabType, setCollabType] = useState<CollaborationType>('workshop');
  const [bioCkb, setBioCkb] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(PRESET_AVATARS[1]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'edit' && partner) {
      setNameCkb(partner.name?.ckb || partner.name?.en || '');
      setSpecialtyCkb(partner.artistTitle?.ckb || partner.artistTitle?.en || '');
      setCountryCkb(partner.country?.ckb || partner.country?.en || 'کوردستان');
      setYear(partner.collaborationYear || new Date().getFullYear());
      setCollabType(partner.collaborationType || 'workshop');
      setBioCkb(partner.bio?.ckb || partner.bio?.en || '');
      setAvatarUrl(partner.avatarUrl || PRESET_AVATARS[1]);
    } else {
      setNameCkb('');
      setSpecialtyCkb('');
      setCountryCkb('کوردستان');
      setYear(new Date().getFullYear());
      setCollabType('workshop');
      setBioCkb('');
      setAvatarUrl(PRESET_AVATARS[1]);
    }
  }, [isOpen, mode, partner]);

  if (!isOpen) return null;

  const typeLabels: Record<CollaborationType, { ckb: string; ar: string; en: string }> = {
    workshop: { ckb: 'وۆرکشۆپ', ar: 'ورشة عمل', en: 'Workshop' },
    residency: { ckb: 'مانەوەی هونەری', ar: 'إقامة فنية', en: 'Residency' },
    biennial: { ckb: 'بیناڵە و پێشانگا', ar: 'بينالي ومعرض', en: 'Biennial' },
    masterclass: { ckb: 'ماستەرکلاس', ar: 'ماستركلاس', en: 'Masterclass' },
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameCkb.trim()) return;
    setIsSaving(true);
    try {
      const id = mode === 'edit' && partner ? partner.id : slugifyId(nameCkb, 'prt');
      const payload: Collaborator = {
        id,
        slug: mode === 'edit' && partner ? partner.slug : id,
        name: {
          ckb: nameCkb.trim(),
          ar: partner?.name?.ar || nameCkb.trim(),
          en: partner?.name?.en || nameCkb.trim(),
        },
        artistTitle: {
          ckb: specialtyCkb.trim() || 'هونەرمەندی هاوبەش',
          ar: partner?.artistTitle?.ar || specialtyCkb.trim() || 'فنان متعاون',
          en: partner?.artistTitle?.en || specialtyCkb.trim() || 'Partner Artist',
        },
        country: {
          ckb: countryCkb.trim() || 'کوردستان',
          ar: partner?.country?.ar || countryCkb.trim() || 'كوردستان',
          en: partner?.country?.en || countryCkb.trim() || 'Kurdistan',
        },
        bio: {
          ckb: bioCkb.trim() || 'هاوکار و هونەرمەندی میوان لە پڕۆژە و پێشانگاکانی پەیمانگەدا.',
          ar: partner?.bio?.ar || bioCkb.trim() || 'فنان متعاون مع المعهد.',
          en: partner?.bio?.en || bioCkb.trim() || 'Collaborating partner artist.',
        },
        avatarUrl: avatarUrl || PRESET_AVATARS[1],
        collaborationType: collabType,
        collaborationTypeLabel: typeLabels[collabType],
        collaborationYear: Number(year) || new Date().getFullYear(),
        galleryPhotos: partner?.galleryPhotos || [],
        curatorialSummary: partner?.curatorialSummary || { ckb: '', ar: '', en: '' },
        featured: partner?.featured ?? false,
      };
      await onSave(payload);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AdminModalShell
      formId={formId}
      title={
        mode === 'edit'
          ? locale === 'ckb' ? 'دەستکاریکردنی هونەرمەندی هاوبەش' : 'Edit Partner Artist'
          : locale === 'ckb' ? 'زیادکردنی هونەرمەندی هاوبەش' : 'Add Partner Artist'
      }
      icon={<Globe className="w-5 h-5" />}
      isRTL={isRTL}
      isSaving={isSaving}
      saveLabel={locale === 'ckb' ? 'پاشەکەوتکردن' : 'Save'}
      cancelLabel={locale === 'ckb' ? 'پاشگەزبوونەوە' : 'Cancel'}
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
            {locale === 'ckb' ? 'ناوی هونەرمەند *' : 'Partner Name *'}
          </label>
          <input
            type="text"
            required
            value={nameCkb}
            onChange={(e) => setNameCkb(e.target.value)}
            placeholder="ناوی هونەرمەندی هاوبەش..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
            {locale === 'ckb' ? 'پسپۆڕی / نازناو' : 'Specialty'}
          </label>
          <input
            type="text"
            value={specialtyCkb}
            onChange={(e) => setSpecialtyCkb(e.target.value)}
            placeholder="نموونە: شێوەکار، سیرامیکساز..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 dark:focus:border-gold"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
            {locale === 'ckb' ? 'جۆری هاوبەشی' : 'Type'}
          </label>
          <select
            value={collabType}
            onChange={(e) => setCollabType(e.target.value as CollaborationType)}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none"
          >
            <option value="workshop">وۆرکشۆپ</option>
            <option value="residency">مانەوەی هونەری</option>
            <option value="biennial">پێشانگا</option>
            <option value="masterclass">ماستەرکلاس</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
            {locale === 'ckb' ? 'وڵات / شار' : 'Country'}
          </label>
          <input
            type="text"
            value={countryCkb}
            onChange={(e) => setCountryCkb(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
            {locale === 'ckb' ? 'ساڵ' : 'Year'}
          </label>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs font-mono text-slate-900 dark:text-white outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
          {locale === 'ckb' ? 'وەسف و ژیاننامە' : 'Bio'}
        </label>
        <textarea
          rows={2}
          value={bioCkb}
          onChange={(e) => setBioCkb(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white outline-none"
        />
      </div>

      <FileUploadDropzone
        mediaType="image"
        compact={true}
        value={avatarUrl}
        label={locale === 'ckb' ? 'وێنەی هونەرمەند' : 'Photo'}
        optional={true}
        presets={PRESET_AVATARS.map((url, idx) => ({ label: `نموونە ${idx + 1}`, url }))}
        onChange={(url) => setAvatarUrl(url)}
      />
    </AdminModalShell>
  );
}
