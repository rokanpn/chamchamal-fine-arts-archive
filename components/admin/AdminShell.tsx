'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { SafeImage } from '@/components/ui/SafeImage';
import { useArchive } from '@/context/ArchiveContext';
import { useLanguage } from '@/context/LanguageContext';
import { useAdminPath } from '@/context/AdminPathContext';
import {
  LayoutDashboard,
  Palette,
  PlusCircle,
  Wrench,
  GraduationCap,
  Building2,
  Globe,
  QrCode,
  Layers,
  SlidersHorizontal,
  LogOut,
  Menu,
  X,
  Eye,
  Users,
} from 'lucide-react';

export type AdminSectionTab =
  | 'overview'
  | 'artworks'
  | 'tools'
  | 'students'
  | 'faculty'
  | 'collaborators'
  | 'plaques'
  | 'departments'
  | 'settings'
  | 'users';

interface AdminShellProps {
  activeSection?: AdminSectionTab | 'artwork-form';
  onSelectSection?: (section: AdminSectionTab) => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function AdminShell({
  activeSection = 'overview',
  onSelectSection,
  title,
  subtitle,
  children,
}: AdminShellProps) {
  const { curator, logout, artworks } = useArchive();
  const { locale, isRTL } = useLanguage();
  const { basePath: adminBasePath, adminPath } = useAdminPath();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: {
    id: AdminSectionTab | 'add-artwork';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    href?: string;
    group: 'main' | 'extra';
  }[] = [
    {
      id: 'overview',
      label: locale === 'ckb' ? 'پوختە' : locale === 'ar' ? 'الملخص' : 'Overview',
      icon: LayoutDashboard,
      group: 'main',
    },
    {
      id: 'artworks',
      label: locale === 'ckb' ? 'بەرهەمەکان' : locale === 'ar' ? 'الأعمال الفنية' : 'Artworks',
      icon: Palette,
      badge: artworks.length,
      group: 'main',
    },
    {
      id: 'add-artwork',
      label: locale === 'ckb' ? 'زیادکردنی بەرهەم' : locale === 'ar' ? 'إضافة عمل فني' : 'Add Artwork',
      icon: PlusCircle,
      href: adminPath('/artworks/new'),
      group: 'main',
    },
    {
      id: 'tools',
      label: locale === 'ckb' ? 'کەرەستەکان' : locale === 'ar' ? 'الأدوات والمواد' : 'Materials',
      icon: Wrench,
      group: 'extra',
    },
    {
      id: 'students',
      label: locale === 'ckb' ? 'خوێندکاران' : locale === 'ar' ? 'الطلاب' : 'Students',
      icon: GraduationCap,
      group: 'extra',
    },
    {
      id: 'faculty',
      label: locale === 'ckb' ? 'دەستەی کارگێڕی' : locale === 'ar' ? 'الهيئة التدريسية' : 'Staff',
      icon: Building2,
      group: 'extra',
    },
    {
      id: 'collaborators',
      label: locale === 'ckb' ? 'هاوبەشەکان' : locale === 'ar' ? 'المتعاونون' : 'Collaborators',
      icon: Globe,
      group: 'extra',
    },
    {
      id: 'plaques',
      label: locale === 'ckb' ? 'پلاتی QR' : locale === 'ar' ? 'بطاقات QR' : 'QR Plaques',
      icon: QrCode,
      group: 'extra',
    },
    {
      id: 'departments',
      label: locale === 'ckb' ? 'بەشەکان' : locale === 'ar' ? 'الأقسام' : 'Departments',
      icon: Layers,
      group: 'extra',
    },
    ...(curator?.role === 'super_admin'
      ? [
          {
            id: 'users' as const,
            label:
              locale === 'ckb'
                ? 'بەڕێوەبردنی بەکارهێنەران'
                : locale === 'ar'
                ? 'إدارة المستخدمين'
                : 'Manage Users',
            icon: Users,
            href: adminPath('/users'),
            group: 'extra' as const,
          },
          {
            id: 'settings' as const,
            label: locale === 'ckb' ? 'ڕێکخستنەکان' : locale === 'ar' ? 'الإعدادات' : 'Settings',
            icon: SlidersHorizontal,
            group: 'extra' as const,
          },
        ]
      : []),
  ];

  const handleNavClick = (item: (typeof navItems)[number]) => {
    setMobileMenuOpen(false);
    if (item.href) {
      router.push(item.href);
      return;
    }
    const isAdminRoot =
      pathname === adminBasePath ||
      pathname === `${adminBasePath}/` ||
      pathname === '/admin';
    if (onSelectSection && isAdminRoot) {
      onSelectSection(item.id as AdminSectionTab);
    } else {
      router.push(adminPath(`?tab=${item.id}`));
    }
  };

  const renderSidebarNav = () => (
    <div className="flex flex-col h-full gap-5">
      {/* Curator Profile Card */}
      <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
        <div className="relative w-10 h-10 rounded-full overflow-hidden border border-indigo-400/50 dark:border-gold/50 shrink-0">
          <SafeImage
            src={
              curator?.avatarUrl ||
              'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=400&q=80'
            }
            alt={curator?.name || 'Curator'}
            fill
            className="object-cover"
          />
        </div>
        <div className="flex flex-col min-w-0 flex-1 text-start">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {curator?.name || 'Curator'}
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
            {curator?.role === 'super_admin'
              ? locale === 'ckb'
                ? 'ئەدمینی سەرەکی'
                : 'Super Admin'
              : curator?.role === 'editor'
              ? locale === 'ckb'
                ? 'داخلکەری بەرهەم'
                : 'Editor'
              : curator?.role || 'Administrator'}
          </span>
        </div>
      </div>

      {/* Main Navigation */}
      <div className="flex flex-col gap-1.5">
        <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {locale === 'ckb' ? 'بەڕێوەبردنی سەرەکی' : locale === 'ar' ? 'الإدارة الرئيسية' : 'Core Studio'}
        </span>
        {navItems
          .filter((n) => n.group === 'main')
          .map((item) => {
            const Icon = item.icon;
            const isActive =
              (item.id === 'add-artwork' && activeSection === 'artwork-form') ||
              activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 dark:from-gold dark:to-amber-500 text-white dark:text-obsidian shadow-md'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                      isActive
                        ? 'bg-white/25 dark:bg-black/20 text-inherit'
                        : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
      </div>

      {/* Other Sections */}
      <div className="flex flex-col gap-1 pt-3 border-t border-slate-200/70 dark:border-white/10">
        <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
          {locale === 'ckb' ? 'بەشەکانی تر' : locale === 'ar' ? 'أقسام أخرى' : 'Archive Sections'}
        </span>
        {navItems
          .filter((n) => n.group === 'extra')
          .map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-gold/15 text-indigo-700 dark:text-gold border border-indigo-200/80 dark:border-gold/35'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
      </div>

      {/* Bottom Quick Links & Logout */}
      <div className="mt-auto pt-4 border-t border-slate-200/70 dark:border-white/10 flex flex-col gap-1.5">
        <Link
          href="/"
          className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
        >
          <Globe className="w-4 h-4 shrink-0 text-indigo-500 dark:text-gold" />
          <span>{locale === 'ckb' ? 'گەڕانەوە بۆ ماڵپەڕ' : 'Back to Website'}</span>
        </Link>

        <Link
          href="/virtual-tour"
          className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
        >
          <Eye className="w-4 h-4 shrink-0 text-indigo-500 dark:text-gold" />
          <span>{locale === 'ckb' ? 'بینینی گەشتی 3D' : 'View 3D Tour'}</span>
        </Link>

        <button
          type="button"
          onClick={async () => {
            await logout();
            router.push(adminPath('/login'));
            router.refresh();
          }}
          className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>{locale === 'ckb' ? 'چوونەدەرەوە' : locale === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className="w-full max-w-7xl mx-auto px-3 sm:px-6 pt-2 pb-16 overflow-x-hidden"
    >
      {/* Mobile Top Sticky Admin Header */}
      <div className="lg:hidden flex items-center justify-between gap-2 mb-4 p-3 rounded-2xl bg-white dark:bg-[#121629] border border-slate-200 dark:border-white/10 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-white hover:bg-slate-200 dark:hover:bg-white/20 transition-colors cursor-pointer shrink-0"
            aria-label="Open Admin Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {title || (locale === 'ckb' ? 'پانێڵی بەڕێوەبردن' : 'Admin Studio')}
            </span>
            {subtitle && (
              <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {subtitle}
              </span>
            )}
          </div>
        </div>

        <Link
          href={adminPath('/artworks/new')}
          className="px-3 py-1.5 rounded-full bg-indigo-600 dark:bg-gold text-white dark:text-obsidian font-bold text-[11px] flex items-center gap-1 shrink-0 shadow-sm"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          <span>{locale === 'ckb' ? 'بەرهەمی نوێ' : 'Add'}</span>
        </Link>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full overflow-y-auto p-4 bg-white dark:bg-[#0e1222] border-e border-slate-200 dark:border-white/10 shadow-2xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200 dark:border-white/10">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {locale === 'ckb' ? 'بەڕێوەبردنی ئەرشیف' : 'Archive Admin'}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarNav()}
          </aside>
        </div>
      )}

      {/* Desktop Fixed-Width RTL Sidebar + Spacious Main Workspace */}
      <div className="flex flex-col lg:flex-row items-start gap-6 w-full">
        <aside className="hidden lg:block w-64 shrink-0 sticky top-6 p-4 rounded-3xl bg-white dark:bg-[#121629] border border-slate-200 dark:border-white/10 shadow-lg">
          {renderSidebarNav()}
        </aside>

        <div className="flex-1 w-full min-w-0">{children}</div>
      </div>
    </div>
  );
}
