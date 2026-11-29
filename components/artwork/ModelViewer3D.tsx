'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { SafeImage } from '@/components/ui/SafeImage';
import { motion } from 'framer-motion';
import { useLanguage } from '@/context/LanguageContext';
import {
  RotateCw,
  Box,
  Maximize2,
  Minimize2,
  X,
  Smartphone,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { withCacheBust } from '@/lib/cacheBust';
import { toSameOriginMediaUrl } from '@/lib/mediaStorage';

if (typeof window !== 'undefined') {
  try {
    useGLTF.setDecoderPath(
      'https://www.gstatic.com/draco/versioned/decoders/1.5.5/',
    );
  } catch {
    // ignore decoder init notice
  }
}

interface ModelViewer3DProps {
  modelUrl: string;
  posterUrl?: string;
  title: string;
  vertices?: string;
  polygons?: string;
}

class ViewerErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: unknown) {
    console.warn('[ModelViewer3D] GLB render error:', error);
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function NormalizedGLBModel({
  url,
  onReady,
}: {
  url: string;
  onReady?: () => void;
}) {
  const { scene } = useGLTF(url, true, true);

  const { clonedScene, uniformScale } = useMemo(() => {
    const clone = scene.clone(true);

    // Disable frustum culling on every mesh so photogrammetry scans never clip or flicker on rotation
    clone.traverse((obj) => {
      obj.frustumCulled = false;
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
      }
    });

    const box = new THREE.Box3().setFromObject(clone);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    clone.position.sub(center);
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = maxDim > 0 ? 2.4 / maxDim : 1;

    return { clonedScene: clone, uniformScale: scale };
  }, [scene]);

  useEffect(() => {
    onReady?.();
  }, [clonedScene, onReady]);

  // Dispose cloned GPU resources cleanly on unmount
  useEffect(() => {
    return () => {
      clonedScene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose?.();
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        mats.forEach((mat) => {
          if (!mat) return;
          Object.values(mat).forEach((val) => {
            if (val && typeof val === 'object' && 'isTexture' in val) {
              (val as THREE.Texture).dispose?.();
            }
          });
          mat.dispose?.();
        });
      });
    };
  }, [clonedScene]);

  return (
    <group scale={uniformScale}>
      <primitive object={clonedScene} />
    </group>
  );
}

export function ModelViewer3D({
  modelUrl,
  posterUrl = '',
  title,
  vertices = '380,000 Vertices',
  polygons = '760,000 Polygons',
}: ModelViewer3DProps) {
  const { locale } = useLanguage();
  const [isLoaded, setIsLoaded] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const controlsRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const directModelUrl = useMemo(() => {
    const normalized = toSameOriginMediaUrl(modelUrl);
    if (!normalized) return '';
    if (
      normalized.startsWith('http://') ||
      normalized.startsWith('https://') ||
      normalized.startsWith('blob:') ||
      normalized.startsWith('data:')
    ) {
      return withCacheBust(normalized);
    }
    if (typeof window !== 'undefined' && normalized.startsWith('/')) {
      return withCacheBust(`${window.location.origin}${normalized}`);
    }
    return withCacheBust(normalized);
  }, [modelUrl]);

  useEffect(() => {
    setIsLoaded(false);
  }, [directModelUrl]);

  // Sync native fullscreen exits (Esc / Android back) and lock body scroll while fullscreen is open
  useEffect(() => {
    const handleFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      }
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleKeyDown);

    const prevOverflow = document.body.style.overflow;
    if (isFullscreen) {
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  const handleResetCamera = () => {
    const controls = controlsRef.current;
    if (controls) {
      controls.target?.set(0, 0, 0);
      controls.object?.position?.set(0, 0.3, 4.2);
      controls.update?.();
    }
  };

  const handleToggleFullscreen = async () => {
    const nextState = !isFullscreen;
    setIsFullscreen(nextState);

    if (nextState) {
      try {
        if (
          containerRef.current &&
          typeof containerRef.current.requestFullscreen === 'function'
        ) {
          await containerRef.current.requestFullscreen();
        }
      } catch {
        // iOS Safari & some mobile browsers rely on CSS fullscreen overlay
      }
    } else {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        // ignore
      }
    }
  };

  const handleToggleAutoRotate = () => {
    setAutoRotate((prev) => !prev);
  };

  const handleActivateAR = () => {
    if (!directModelUrl || typeof window === 'undefined') return;
    const ua = window.navigator.userAgent.toLowerCase();
    const isAndroid = /android/.test(ua);

    if (isAndroid) {
      const intentUrl = `intent://arvr.google.com/scene-viewer/1.0?file=${encodeURIComponent(
        directModelUrl,
      )}&mode=ar_preferred#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;end;`;
      window.location.href = intentUrl;
      return;
    }

    // iOS / Desktop fallback
    window.open(directModelUrl, '_blank', 'noopener,noreferrer');
  };

  const loadingFallback = (
    <div className="relative w-full h-full flex items-center justify-center z-10">
      {posterUrl && (
        <SafeImage
          src={posterUrl}
          alt={title}
          fill
          priority
          fallbackSrc=""
          className="object-cover object-center opacity-40 blur-sm"
        />
      )}
      <div className="absolute inset-0 bg-obsidian/60 backdrop-blur-md" />
      <div className="relative z-20 flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-full border-2 border-gold/30 border-t-gold animate-spin" />
        <span className="text-xs text-gold font-medium font-serif tracking-wider">
          {locale === 'ckb'
            ? 'ئامادەکردنی مۆدێلی ۳D...'
            : locale === 'ar'
            ? 'تهيئة المجسم ثلاثي الأبعاد...'
            : 'Initializing 3D Mesh...'}
        </span>
      </div>
    </div>
  );

  const errorFallback = (
    <div className="flex flex-col items-center justify-center h-full gap-2 p-6 text-center text-parchment z-20">
      <AlertCircle className="w-8 h-8 text-gold" />
      <span className="text-xs font-bold">
        {locale === 'ckb'
          ? 'نەتوانرا مۆدێلی 3D پیشان بدرێت'
          : 'Unable to render 3D model'}
      </span>
    </div>
  );

  return (
    <div
      ref={containerRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[9999] w-screen h-screen bg-black overflow-hidden flex items-center justify-center'
          : 'relative w-full aspect-[4/3] sm:aspect-[16/10] md:aspect-[16/9] max-h-[580px] rounded-3xl bg-gradient-to-b from-[#131317] via-obsidian-surface to-obsidian border border-museum-border overflow-hidden shadow-art-card flex items-center justify-center'
      }
    >
      {/* Museum Overhead Spotlight Radial Gradient */}
      <div className="absolute inset-0 bg-radial-vignette pointer-events-none z-10" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-1/2 bg-gold/10 blur-[100px] pointer-events-none z-10" />

      {/* Three.js Canvas Stage */}
      {directModelUrl ? (
        <ViewerErrorBoundary key={`err-${directModelUrl}`} fallback={errorFallback}>
          {!isLoaded && (
            <div className="absolute inset-0 z-25 pointer-events-none">
              {loadingFallback}
            </div>
          )}
          <Suspense fallback={loadingFallback}>
            <Canvas
              key={`r3f-${directModelUrl}`}
              camera={{ position: [0, 0.3, 4.2], fov: 45, near: 0.01, far: 1000 }}
              dpr={[1, 1.5]}
              gl={{
                antialias: true,
                alpha: true,
                powerPreference: 'high-performance',
              }}
              style={{
                width: '100%',
                height: '100%',
                touchAction: 'none',
                display: 'block',
              }}
              className="relative z-20 cursor-grab active:cursor-grabbing"
            >
              <ambientLight intensity={1.35} color="#ffffff" />
              <hemisphereLight args={['#ffffff', '#1d1f2b', 1.15]} />
              <directionalLight position={[4, 6, 5]} intensity={1.8} color="#fffbf2" />
              <directionalLight position={[-4, 3, -4]} intensity={1.0} color="#fff3d1" />

              <NormalizedGLBModel
                url={directModelUrl}
                onReady={() => setIsLoaded(true)}
              />

              <OrbitControls
                ref={controlsRef}
                makeDefault
                enablePan={false}
                enableDamping
                dampingFactor={0.08}
                minDistance={1.5}
                maxDistance={8}
                target={[0, 0, 0]}
                autoRotate={autoRotate}
                autoRotateSpeed={1.6}
              />
            </Canvas>
          </Suspense>
        </ViewerErrorBoundary>
      ) : (
        loadingFallback
      )}

      {/* Top Floating Curatorial Metric Ribbon + Fullscreen / Close Controls */}
      <div className="absolute top-4 inset-x-4 z-30 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-xl border border-gold/30 shadow-glass-pill pointer-events-auto">
          <Box className="w-4 h-4 text-gold animate-spin-slow" />
          <span className="text-[11px] font-semibold text-gold-shimmer">
            {locale === 'ckb'
              ? 'سکانی ۳D فۆتۆگرامەتری'
              : locale === 'ar'
              ? 'مسح ثلاثي الأبعاد عالي الدقة'
              : '3D Photogrammetry Model'}
          </span>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/50 backdrop-blur-xl border border-white/10 text-[11px] text-museum-secondary font-mono">
            <span>{vertices}</span>
            <span className="text-gold">•</span>
            <span>{polygons}</span>
          </div>

          {isFullscreen ? (
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={locale === 'ckb' ? 'داخستنی شاشەی تەواو' : 'Exit Fullscreen'}
              aria-label="Close Fullscreen"
              className="p-2.5 rounded-full bg-black/75 hover:bg-black text-white border border-white/25 shadow-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={locale === 'ckb' ? 'شاشەی تەواو' : 'Fullscreen'}
              aria-label="Enter Fullscreen"
              className="p-2 rounded-full bg-black/60 hover:bg-black/80 text-parchment border border-white/20 shadow-glass-pill transition-colors cursor-pointer"
            >
              <Maximize2 className="w-4 h-4 text-gold" />
            </button>
          )}
        </div>
      </div>

      {/* Bottom Floating Control Bar */}
      <div className="absolute bottom-4 inset-x-4 z-30 flex items-center justify-between gap-3 pointer-events-none">
        {/* Camera, Turntable & Fullscreen Controls */}
        <div className="flex items-center gap-2 p-1.5 rounded-full bg-obsidian-elevated/85 backdrop-blur-2xl border border-museum-border shadow-glass-nav pointer-events-auto">
          <button
            type="button"
            onClick={handleToggleAutoRotate}
            title={autoRotate ? 'Pause Rotation' : 'Start Rotation'}
            className={`p-2 rounded-full transition-colors ${
              autoRotate
                ? 'bg-gold/20 text-gold-light border border-gold/30'
                : 'text-museum-secondary hover:text-parchment hover:bg-white/5'
            }`}
          >
            <RotateCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleResetCamera}
            title="Reset Camera Angle"
            className="p-2 rounded-full text-museum-secondary hover:text-parchment hover:bg-white/5 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            className="p-2 rounded-full text-museum-secondary hover:text-parchment hover:bg-white/5 transition-colors"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4 text-gold" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Prominent Floating AR Launch Button */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          whileHover={{ scale: 1.04 }}
          onClick={handleActivateAR}
          className="group pointer-events-auto flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-gold via-gold-light to-gold text-obsidian font-bold text-xs shadow-gold-glow hover:shadow-gold-glow-lg transition-all animate-gold-pulse cursor-pointer"
        >
          <Smartphone className="w-4 h-4 text-obsidian group-hover:scale-110 transition-transform" />
          <span>
            {locale === 'ckb'
              ? 'لە ژوورەکەتدا بیبینە (AR)'
              : locale === 'ar'
              ? 'عرض في مساحتك (AR)'
              : 'View in Your Space (AR)'}
          </span>
        </motion.button>
      </div>
    </div>
  );
}
