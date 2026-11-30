'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { useLanguage } from '@/context/LanguageContext';
import { useNavigationTransition } from '@/context/NavigationTransitionContext';
import { useAdminBasePath } from '@/context/AdminPathContext';
import { Palette, Sparkles, GraduationCap, Building2, Globe, Loader2 } from 'lucide-react';

interface NavDestination {
  id: string;
  labelKey: 'gallery' | 'tools' | 'students' | 'faculty' | 'collaborators';
  href: string;
  icon: React.ElementType;
  badge?: string;
  matchPrefix?: string;
}

const DESTINATIONS: NavDestination[] = [
  { id: 'gallery', labelKey: 'gallery', href: '/', icon: Palette },
  { id: 'tools', labelKey: 'tools', href: '/tools', icon: Sparkles, matchPrefix: '/tools' },
  { id: 'students', labelKey: 'students', href: '/students', icon: GraduationCap, matchPrefix: '/students' },
  { id: 'faculty', labelKey: 'faculty', href: '/about/faculty', icon: Building2, matchPrefix: '/about' },
  { id: 'collaborators', labelKey: 'collaborators', href: '/collaborators', icon: Globe, matchPrefix: '/collaborators' },
];

export function BottomNav() {
  const { t } = useLanguage();
  const { navigateTo, prefetch, navigatingHref } = useNavigationTransition();
  const pathname = usePathname();
  const adminBasePath = useAdminBasePath();

  if (
    pathname?.startsWith('/virtual-tour') ||
    pathname === adminBasePath ||
    pathname?.startsWith(`${adminBasePath}/`) ||
    pathname === '/admin' ||
    pathname?.startsWith('/admin/')
  ) {
    return null;
  }

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-[max(0.6rem,env(safe-area-inset-bottom))] inset-x-0 z-40 max-w-[320px] xs:max-w-[350px] mx-auto md:hidden landscape:hidden print:hidden px-2 pointer-events-none"
    >
      {/* Sleek Modern Floating App Dock (True Frosted Glass) */}
      <div className="relative flex items-center justify-between px-2 py-1 rounded-full md:backdrop-blur-2xl bg-white/65 dark:bg-[#10152E]/70 border border-white/65 dark:border-indigo-300/20 shadow-glass-nav dark:shadow-glass-dark pointer-events-auto">
        {/* Subtle top edge specular light line */}
        <div className="absolute inset-x-8 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/80 dark:via-indigo-300/30 to-transparent pointer-events-none" />

        {DESTINATIONS.map((dest) => {
          const Icon = dest.icon;
          const isActive = dest.matchPrefix
            ? pathname.startsWith(dest.matchPrefix)
            : pathname === dest.href;
          const isPendingNav = navigatingHref === dest.href;
          const label = t.nav[dest.labelKey];

          return (
            <button
              key={dest.id}
              type="button"
              onClick={() => navigateTo(dest.href)}
              onPointerDown={() => prefetch(dest.href)}
              aria-label={label}
              title={label}
              className="relative flex items-center justify-center w-11 h-10 rounded-full focus:outline-none select-none cursor-pointer active:scale-90 transition-transform"
            >
              <div className="relative flex flex-col items-center justify-center">
                {/* Centered Active State Indicator: Perfectly Proportional Frosted Orb */}
                {(isActive || isPendingNav) && (
                  <motion.div
                    layoutId="bottom-nav-active-aura"
                    transition={{
                      type: 'spring',
                      stiffness: 480,
                      damping: 32,
                    }}
                    className="absolute -inset-2 rounded-full bg-gradient-to-b from-indigo-400/25 via-violet-400/15 to-white/25 dark:from-indigo-400/30 dark:via-violet-500/20 dark:to-transparent border border-indigo-400/45 dark:border-indigo-300/35 shadow-[0_0_16px_rgba(99,102,241,0.28)] -z-10"
                  />
                )}

                {/* Tactile Icon */}
                <div className="relative flex items-center justify-center">
                  {isPendingNav ? (
                    <Loader2 className="w-5 h-5 text-indigo-600 dark:text-indigo-300 animate-spin" />
                  ) : (
                    <Icon
                      className={`w-5 h-5 transition-colors duration-200 ${
                        isActive
                          ? 'text-indigo-600 dark:text-indigo-300'
                          : 'text-slate-500 dark:text-slate-300/75 hover:text-slate-900 dark:hover:text-white'
                      }`}
                      strokeWidth={isActive ? 2.3 : 1.8}
                    />
                  )}

                  {dest.badge && !isPendingNav && (
                    <span className="absolute -top-0.5 -end-1 w-2 h-2 rounded-full bg-indigo-500 shadow-[0_0_6px_rgba(99,102,241,0.8)]" />
                  )}
                </div>

                {/* Active Micro Dot Indicator Centered Under Icon */}
                {(isActive || isPendingNav) && (
                  <motion.span
                    layoutId="active-dot"
                    className="w-1 h-1 rounded-full bg-indigo-600 dark:bg-indigo-300 shadow-[0_0_8px_rgba(99,102,241,0.85)] mt-0.5"
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                )}

                {/* Screen-reader accessible label (hidden visually for a modern clean icon dock) */}
                <span className="sr-only">{label}</span>
              </div>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
