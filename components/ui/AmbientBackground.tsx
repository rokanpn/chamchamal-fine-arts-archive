'use client';

import React from 'react';

interface DustParticle {
  left: string;
  top: string;
  size: number;
  duration: string;
  delay: string;
  color: string;
  glow: string;
  drift: 'a' | 'b' | 'c';
}

// 22 deterministic light-mode luminous dust particles (iridescent pearl, sky blue, lavender, faint warm gold)
const LIGHT_DUST: DustParticle[] = [
  { left: '6%', top: '82%', size: 2.5, duration: '15s', delay: '-2s', color: 'rgba(255, 255, 255, 0.95)', glow: 'rgba(125, 211, 252, 0.65)', drift: 'a' },
  { left: '12%', top: '64%', size: 2.0, duration: '18s', delay: '-6s', color: 'rgba(186, 230, 253, 0.9)', glow: 'rgba(125, 211, 252, 0.6)', drift: 'b' },
  { left: '18%', top: '90%', size: 3.0, duration: '21s', delay: '-11s', color: 'rgba(253, 230, 138, 0.75)', glow: 'rgba(251, 191, 36, 0.45)', drift: 'c' },
  { left: '24%', top: '48%', size: 1.8, duration: '16s', delay: '-4s', color: 'rgba(221, 214, 254, 0.95)', glow: 'rgba(167, 139, 250, 0.6)', drift: 'a' },
  { left: '29%', top: '76%', size: 2.4, duration: '19s', delay: '-14s', color: 'rgba(255, 255, 255, 0.9)', glow: 'rgba(199, 210, 254, 0.7)', drift: 'b' },
  { left: '34%', top: '58%', size: 2.2, duration: '17s', delay: '-8s', color: 'rgba(125, 211, 252, 0.85)', glow: 'rgba(56, 189, 248, 0.55)', drift: 'c' },
  { left: '39%', top: '88%', size: 2.8, duration: '22s', delay: '-3s', color: 'rgba(255, 255, 255, 0.95)', glow: 'rgba(167, 139, 250, 0.55)', drift: 'a' },
  { left: '44%', top: '38%', size: 1.8, duration: '15s', delay: '-9s', color: 'rgba(254, 240, 138, 0.8)', glow: 'rgba(245, 158, 11, 0.4)', drift: 'b' },
  { left: '49%', top: '72%', size: 2.6, duration: '20s', delay: '-16s', color: 'rgba(199, 210, 254, 0.95)', glow: 'rgba(129, 140, 248, 0.6)', drift: 'c' },
  { left: '54%', top: '52%', size: 2.0, duration: '18s', delay: '-5s', color: 'rgba(255, 255, 255, 0.92)', glow: 'rgba(186, 230, 253, 0.7)', drift: 'a' },
  { left: '59%', top: '85%', size: 2.5, duration: '23s', delay: '-12s', color: 'rgba(196, 181, 253, 0.9)', glow: 'rgba(139, 92, 246, 0.55)', drift: 'b' },
  { left: '64%', top: '44%', size: 2.2, duration: '16s', delay: '-7s', color: 'rgba(186, 230, 253, 0.95)', glow: 'rgba(56, 189, 248, 0.6)', drift: 'c' },
  { left: '69%', top: '79%', size: 3.0, duration: '21s', delay: '-1s', color: 'rgba(253, 230, 138, 0.72)', glow: 'rgba(251, 191, 36, 0.42)', drift: 'a' },
  { left: '74%', top: '61%', size: 1.9, duration: '17s', delay: '-10s', color: 'rgba(255, 255, 255, 0.95)', glow: 'rgba(129, 140, 248, 0.6)', drift: 'b' },
  { left: '79%', top: '92%', size: 2.4, duration: '19s', delay: '-15s', color: 'rgba(221, 214, 254, 0.92)', glow: 'rgba(167, 139, 250, 0.58)', drift: 'c' },
  { left: '84%', top: '50%', size: 2.1, duration: '16s', delay: '-6s', color: 'rgba(125, 211, 252, 0.88)', glow: 'rgba(56, 189, 248, 0.55)', drift: 'a' },
  { left: '89%', top: '74%', size: 2.7, duration: '22s', delay: '-13s', color: 'rgba(255, 255, 255, 0.95)', glow: 'rgba(199, 210, 254, 0.7)', drift: 'b' },
  { left: '94%', top: '42%', size: 1.8, duration: '15s', delay: '-4s', color: 'rgba(253, 230, 138, 0.78)', glow: 'rgba(251, 191, 36, 0.4)', drift: 'c' },
  { left: '15%', top: '32%', size: 2.2, duration: '18s', delay: '-9s', color: 'rgba(255, 255, 255, 0.9)', glow: 'rgba(125, 211, 252, 0.6)', drift: 'a' },
  { left: '46%', top: '28%', size: 2.4, duration: '20s', delay: '-17s', color: 'rgba(199, 210, 254, 0.9)', glow: 'rgba(129, 140, 248, 0.55)', drift: 'b' },
  { left: '71%', top: '30%', size: 2.0, duration: '17s', delay: '-3s', color: 'rgba(221, 214, 254, 0.9)', glow: 'rgba(167, 139, 250, 0.6)', drift: 'c' },
  { left: '91%', top: '86%', size: 2.6, duration: '21s', delay: '-11s', color: 'rgba(255, 255, 255, 0.95)', glow: 'rgba(186, 230, 253, 0.7)', drift: 'a' },
];

// 26 deterministic dark-mode luminous star-dust particles (varying 1.5px - 3px)
const DARK_DUST: DustParticle[] = [
  { left: '5%', top: '78%', size: 1.8, duration: '16s', delay: '-3s', color: 'rgba(224, 231, 255, 0.9)', glow: 'rgba(129, 140, 248, 0.7)', drift: 'a' },
  { left: '9%', top: '42%', size: 2.4, duration: '21s', delay: '-9s', color: 'rgba(186, 230, 253, 0.85)', glow: 'rgba(56, 189, 248, 0.6)', drift: 'b' },
  { left: '14%', top: '88%', size: 1.5, duration: '15s', delay: '-1s', color: 'rgba(255, 255, 255, 0.95)', glow: 'rgba(167, 139, 250, 0.7)', drift: 'c' },
  { left: '19%', top: '62%', size: 2.8, duration: '24s', delay: '-14s', color: 'rgba(253, 230, 138, 0.75)', glow: 'rgba(251, 191, 36, 0.5)', drift: 'a' },
  { left: '23%', top: '29%', size: 1.6, duration: '17s', delay: '-6s', color: 'rgba(221, 214, 254, 0.9)', glow: 'rgba(139, 92, 246, 0.65)', drift: 'b' },
  { left: '28%', top: '72%', size: 2.2, duration: '19s', delay: '-11s', color: 'rgba(165, 243, 252, 0.85)', glow: 'rgba(34, 211, 238, 0.55)', drift: 'c' },
  { left: '33%', top: '51%', size: 1.8, duration: '16s', delay: '-4s', color: 'rgba(255, 255, 255, 0.9)', glow: 'rgba(129, 140, 248, 0.65)', drift: 'a' },
  { left: '37%', top: '91%', size: 3.0, duration: '23s', delay: '-16s', color: 'rgba(199, 210, 254, 0.95)', glow: 'rgba(99, 102, 241, 0.7)', drift: 'b' },
  { left: '42%', top: '36%', size: 1.5, duration: '15s', delay: '-7s', color: 'rgba(253, 230, 138, 0.72)', glow: 'rgba(245, 158, 11, 0.45)', drift: 'c' },
  { left: '46%', top: '66%', size: 2.5, duration: '20s', delay: '-12s', color: 'rgba(221, 214, 254, 0.9)', glow: 'rgba(167, 139, 250, 0.7)', drift: 'a' },
  { left: '51%', top: '83%', size: 2.0, duration: '18s', delay: '-2s', color: 'rgba(255, 255, 255, 0.95)', glow: 'rgba(186, 230, 253, 0.7)', drift: 'b' },
  { left: '55%', top: '24%', size: 2.2, duration: '19s', delay: '-10s', color: 'rgba(125, 211, 252, 0.85)', glow: 'rgba(56, 189, 248, 0.6)', drift: 'c' },
  { left: '60%', top: '57%', size: 1.7, duration: '16s', delay: '-5s', color: 'rgba(224, 231, 255, 0.9)', glow: 'rgba(129, 140, 248, 0.65)', drift: 'a' },
  { left: '64%', top: '75%', size: 2.8, duration: '22s', delay: '-15s', color: 'rgba(253, 230, 138, 0.78)', glow: 'rgba(251, 191, 36, 0.5)', drift: 'b' },
  { left: '69%', top: '40%', size: 1.6, duration: '17s', delay: '-8s', color: 'rgba(255, 255, 255, 0.92)', glow: 'rgba(167, 139, 250, 0.65)', drift: 'c' },
  { left: '73%', top: '89%', size: 2.3, duration: '21s', delay: '-3s', color: 'rgba(165, 243, 252, 0.88)', glow: 'rgba(34, 211, 238, 0.58)', drift: 'a' },
  { left: '78%', top: '53%', size: 1.9, duration: '18s', delay: '-13s', color: 'rgba(221, 214, 254, 0.9)', glow: 'rgba(139, 92, 246, 0.65)', drift: 'b' },
  { left: '82%', top: '31%', size: 2.6, duration: '20s', delay: '-6s', color: 'rgba(255, 255, 255, 0.95)', glow: 'rgba(129, 140, 248, 0.7)', drift: 'c' },
  { left: '87%', top: '70%', size: 1.5, duration: '15s', delay: '-1s', color: 'rgba(186, 230, 253, 0.88)', glow: 'rgba(56, 189, 248, 0.6)', drift: 'a' },
  { left: '91%', top: '84%', size: 2.9, duration: '23s', delay: '-17s', color: 'rgba(253, 230, 138, 0.75)', glow: 'rgba(251, 191, 36, 0.45)', drift: 'b' },
  { left: '95%', top: '46%', size: 2.0, duration: '18s', delay: '-9s', color: 'rgba(224, 231, 255, 0.9)', glow: 'rgba(167, 139, 250, 0.65)', drift: 'c' },
  { left: '12%', top: '18%', size: 1.8, duration: '17s', delay: '-11s', color: 'rgba(255, 255, 255, 0.9)', glow: 'rgba(186, 230, 253, 0.65)', drift: 'a' },
  { left: '31%', top: '14%', size: 2.2, duration: '19s', delay: '-4s', color: 'rgba(199, 210, 254, 0.9)', glow: 'rgba(129, 140, 248, 0.65)', drift: 'b' },
  { left: '58%', top: '15%', size: 2.5, duration: '21s', delay: '-12s', color: 'rgba(165, 243, 252, 0.85)', glow: 'rgba(34, 211, 238, 0.55)', drift: 'c' },
  { left: '77%', top: '19%', size: 1.6, duration: '16s', delay: '-7s', color: 'rgba(221, 214, 254, 0.9)', glow: 'rgba(167, 139, 250, 0.65)', drift: 'a' },
  { left: '85%', top: '93%', size: 2.4, duration: '20s', delay: '-14s', color: 'rgba(255, 255, 255, 0.95)', glow: 'rgba(129, 140, 248, 0.7)', drift: 'b' },
];

export function AmbientBackground() {
  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none bg-transparent transition-colors duration-500"
      aria-hidden="true"
    >
      {/* =====================================================================
          LIGHT MODE: Soft Pastel Mesh + Flowing Silk Ribbons + Luminous Dust
         ===================================================================== */}
      <div className="absolute inset-0 opacity-100 dark:opacity-0 transition-opacity duration-500">
        {/* Soft Pastel Wash Base */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              radial-gradient(at 15% 15%, rgba(186, 230, 253, 0.78) 0px, transparent 55%),
              radial-gradient(at 85% 12%, rgba(221, 214, 254, 0.78) 0px, transparent 52%),
              radial-gradient(at 78% 80%, rgba(199, 210, 254, 0.72) 0px, transparent 55%),
              radial-gradient(at 18% 82%, rgba(224, 242, 254, 0.78) 0px, transparent 52%),
              radial-gradient(at 50% 45%, rgba(255, 255, 255, 0.85) 0px, transparent 65%)
            `,
          }}
        />

        {/* Flowing Silk Ribbon 1 (Sky Blue -> Lavender -> Pearl) */}
        <div className="ambient-motion ambient-ribbon-1 absolute -inset-x-[35%] top-[4%] h-[42vh] min-h-[260px] opacity-[0.52]">
          <svg
            viewBox="0 0 1440 400"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient id="silk-ribbon-1" x1="0%" y1="0%" x2="100%" y2="30%">
                <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.25" />
                <stop offset="30%" stopColor="#38BDF8" stopOpacity="0.65" />
                <stop offset="65%" stopColor="#A78BFA" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.35" />
              </linearGradient>
            </defs>
            <path
              d="M0,190 C240,60 460,300 740,170 C1020,40 1220,260 1440,140 L1440,220 C1210,335 1010,120 740,245 C460,375 240,140 0,265 Z"
              fill="url(#silk-ribbon-1)"
            />
            <path
              d="M0,195 C240,65 460,305 740,175 C1020,45 1220,265 1440,145"
              fill="none"
              stroke="rgba(255,255,255,0.8)"
              strokeWidth="1.6"
            />
          </svg>
        </div>

        {/* Flowing Silk Ribbon 2 (Periwinkle -> Translucent Pearl -> Sky Blue) */}
        <div className="ambient-motion ambient-ribbon-2 absolute -inset-x-[35%] top-[28%] h-[46vh] min-h-[280px] opacity-[0.46]">
          <svg
            viewBox="0 0 1440 420"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient id="silk-ribbon-2" x1="0%" y1="20%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#A5B4FC" stopOpacity="0.28" />
                <stop offset="35%" stopColor="#818CF8" stopOpacity="0.62" />
                <stop offset="70%" stopColor="#FFFFFF" stopOpacity="0.78" />
                <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.3" />
              </linearGradient>
            </defs>
            <path
              d="M0,250 C280,360 520,110 800,225 C1060,330 1240,140 1440,210 L1440,275 C1240,215 1055,395 795,295 C520,185 280,415 0,310 Z"
              fill="url(#silk-ribbon-2)"
            />
            <path
              d="M0,250 C280,360 520,110 800,225 C1060,330 1240,140 1440,210"
              fill="none"
              stroke="rgba(255,255,255,0.85)"
              strokeWidth="1.4"
            />
          </svg>
        </div>

        {/* Flowing Silk Ribbon 3 (Lavender -> Periwinkle -> Soft Pearl) */}
        <div className="ambient-motion ambient-ribbon-3 absolute -inset-x-[35%] bottom-[2%] h-[40vh] min-h-[240px] opacity-[0.48]">
          <svg
            viewBox="0 0 1440 380"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient id="silk-ribbon-3" x1="15%" y1="0%" x2="90%" y2="40%">
                <stop offset="0%" stopColor="#C4B5FD" stopOpacity="0.28" />
                <stop offset="40%" stopColor="#A78BFA" stopOpacity="0.6" />
                <stop offset="75%" stopColor="#818CF8" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.28" />
              </linearGradient>
            </defs>
            <path
              d="M0,150 C290,260 540,70 830,185 C1090,285 1270,120 1440,175 L1440,235 C1265,185 1085,340 825,245 C540,130 285,315 0,205 Z"
              fill="url(#silk-ribbon-3)"
            />
          </svg>
        </div>

        {/* Light Mode Floating Luminous Dust */}
        {LIGHT_DUST.map((p, idx) => (
          <span
            key={`light-dust-${idx}`}
            className={`ambient-motion ambient-dust-${p.drift} absolute rounded-full`}
            style={{
              left: p.left,
              top: p.top,
              width: `${p.size}px`,
              height: `${p.size}px`,
              backgroundColor: p.color,
              boxShadow: `0 0 8px 1px ${p.glow}`,
              animationDuration: p.duration,
              animationDelay: p.delay,
            }}
          />
        ))}
      </div>

      {/* =====================================================================
          DARK MODE: Living Aurora Mesh Orbs + Star-Like Luminous Dust
         ===================================================================== */}
      <div className="absolute inset-0 opacity-0 dark:opacity-100 transition-opacity duration-500">
        {/* Deep Midnight Slate Base */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              radial-gradient(at 50% 0%, rgba(30, 41, 92, 0.48) 0px, transparent 65%),
              radial-gradient(at 50% 100%, rgba(15, 23, 42, 0.65) 0px, transparent 70%)
            `,
          }}
        />

        {/* Aurora Blob 1: Deep Indigo */}
        <div className="ambient-motion ambient-aurora-1 absolute -top-[14%] -start-[10%] w-[360px] sm:w-[620px] h-[360px] sm:h-[620px] rounded-full bg-indigo-500/40 blur-[90px] sm:blur-[110px]" />

        {/* Aurora Blob 2: Luminous Violet */}
        <div className="ambient-motion ambient-aurora-2 absolute top-[12%] -end-[12%] w-[340px] sm:w-[580px] h-[340px] sm:h-[580px] rounded-full bg-violet-500/35 blur-[90px] sm:blur-[110px]" />

        {/* Aurora Blob 3: Soft Cyan-Blue */}
        <div className="ambient-motion ambient-aurora-3 absolute -bottom-[16%] left-[18%] w-[380px] sm:w-[640px] h-[320px] sm:h-[520px] rounded-full bg-cyan-400/28 blur-[85px] sm:blur-[105px]" />

        {/* Aurora Blob 4: Subtle Warm Amber-Gold Accent */}
        <div className="ambient-motion ambient-aurora-4 absolute top-[38%] left-[38%] w-[260px] sm:w-[420px] h-[260px] sm:h-[420px] rounded-full bg-amber-400/20 blur-[85px] sm:blur-[100px]" />

        {/* Dark Mode Floating Luminous Dust */}
        {DARK_DUST.map((p, idx) => (
          <span
            key={`dark-dust-${idx}`}
            className={`ambient-motion ambient-dust-${p.drift} absolute rounded-full`}
            style={{
              left: p.left,
              top: p.top,
              width: `${p.size}px`,
              height: `${p.size}px`,
              backgroundColor: p.color,
              boxShadow: `0 0 9px 1px ${p.glow}`,
              animationDuration: p.duration,
              animationDelay: p.delay,
            }}
          />
        ))}
      </div>

      {/* Subtle Soft Edge Vignette */}
      <div className="absolute inset-0 bg-radial-vignette pointer-events-none" />
    </div>
  );
}
