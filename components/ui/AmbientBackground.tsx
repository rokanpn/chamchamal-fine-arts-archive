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
          LIGHT MODE: Calm, Airy Sky-Blue -> Lavender -> Clean White Gradient
         ===================================================================== */}
      <div className="absolute inset-0 opacity-100 dark:opacity-0 transition-opacity duration-500 bg-gradient-to-br from-[#eef6ff] via-[#f4f3ff] to-[#f8fafc]">
        {/* Faint Wide Sky-Blue Glow */}
        <div
          className="absolute -top-[18%] -start-[12%] w-[520px] sm:w-[760px] h-[520px] sm:h-[760px] rounded-full opacity-30 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(125, 211, 252, 0.55) 0%, transparent 70%)',
          }}
        />
        {/* Faint Wide Lavender Glow */}
        <div
          className="absolute -bottom-[18%] -end-[10%] w-[500px] sm:w-[720px] h-[500px] sm:h-[720px] rounded-full opacity-25 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(196, 181, 253, 0.55) 0%, transparent 70%)',
          }}
        />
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
