'use client';

import React, { useState, useRef, useMemo, Suspense, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import * as THREE from 'three';
import { SafeImage } from '@/components/ui/SafeImage';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import { useArchive, AmbientTrack } from '@/context/ArchiveContext';
import { useLanguage } from '@/context/LanguageContext';
import { useNavigationTransition } from '@/context/NavigationTransitionContext';
import { useResolvedAudioUrl } from '@/hooks/useResolvedAudioUrl';
import { Artwork, getArtworkDepartment, getArtworkDepartmentLabel } from '@/data/artworks';
import { LandscapeOrientationPrompt } from './controls/LandscapeOrientationPrompt';
import { DualVirtualJoysticks } from './controls/DualVirtualJoysticks';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Maximize,
  Minimize,
  Volume2,
  VolumeX,
  Sparkles,
  Compass,
  X,
  ExternalLink,
  Eye,
  Crosshair,
  Move,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Music,
  DoorOpen,
  Box,
  Loader2,
  RotateCcw,
  RotateCw,
} from 'lucide-react';

// Scene component imports (keep Lobby immediate; lazy-load heavy halls for fast startup)
import { LobbyScene, SceneType, LobbyHallId } from './scenes/LobbyScene';

const PaintingScene = dynamic(
  () => import('./scenes/PaintingScene').then((m) => m.PaintingScene),
  { ssr: false },
);
const SculptureScene = dynamic(
  () => import('./scenes/SculptureScene').then((m) => m.SculptureScene),
  { ssr: false },
);
const MixedScene = dynamic(
  () => import('./scenes/MixedScene').then((m) => m.MixedScene),
  { ssr: false },
);

// Bridges R3F Suspense fallback state to outer HTML loading bar
function SceneChunkFallback({ onSuspending }: { onSuspending: (loading: boolean) => void }) {
  useEffect(() => {
    onSuspending(true);
    return () => onSuspending(false);
  }, [onSuspending]);
  return null;
}

// Bridges Drei asset loading progress to outer HUD progress bar
function AssetProgressReporter({
  onProgress,
}: {
  onProgress: (state: { active: boolean; progress: number }) => void;
}) {
  const { active, progress } = useProgress();
  useEffect(() => {
    onProgress({ active, progress });
  }, [active, progress, onProgress]);
  return null;
}

// Walking speed constant (used only for HUD logic, actual movement is in scene rigs)
const ENTRY_BUFFER = 5.0;
const SPACING_INTERVAL = 5.5;

// Synchronizes Three.js perspective camera aspect ratio and WebGL renderer on iOS Safari rotation/resize
function CameraAndRendererResizeSync() {
  const { camera, gl } = useThree();

  useEffect(() => {
    const handleResize = () => {
      const container = gl.domElement.parentElement;
      const width = container ? container.clientWidth : window.innerWidth;
      const height = container
        ? container.clientHeight
        : window.visualViewport?.height || window.innerHeight;
      if (width > 0 && height > 0) {
        if ('aspect' in camera) {
          (camera as THREE.PerspectiveCamera).aspect = width / height;
          (camera as THREE.PerspectiveCamera).updateProjectionMatrix();
        }
        gl.setSize(width, height, false);
      }
    };

    handleResize();

    const onOrientation = () => {
      handleResize();
      setTimeout(handleResize, 100);
      setTimeout(handleResize, 300);
      setTimeout(handleResize, 500);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', onOrientation);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleResize);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', onOrientation);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleResize);
      }
    };
  }, [camera, gl]);

  return null;
}

// Main Interactive Virtual 3D Multi-Room Museum Component
export function VirtualTourClient() {
  const { artworks, gallerySettings } = useArchive();
  const { locale, isRTL } = useLanguage();
  const { navigateTo, prefetch, navigatingHref, isNavigating } = useNavigationTransition();
  const containerRef = useRef<HTMLDivElement>(null);

  const isExitingToHome = navigatingHref === '/';

  // Mobile DPR & Off-screen/Background Render Pause
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [isCanvasActive, setIsCanvasActive] = useState(true);

  useEffect(() => {
    const checkMobile = () =>
      setIsMobileViewport(
        window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches,
      );
    checkMobile();
    window.addEventListener('resize', checkMobile);

    const handleVisibility = () => {
      setIsCanvasActive(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let observer: IntersectionObserver | null = null;
    if (containerRef.current && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        ([entry]) => {
          setIsCanvasActive(entry.isIntersecting && document.visibilityState === 'visible');
        },
        { threshold: 0.05 },
      );
      observer.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener('resize', checkMobile);
      document.removeEventListener('visibilitychange', handleVisibility);
      observer?.disconnect();
    };
  }, []);

  // ─────────────────────────────────────────────────────────────
  // Scene Management State (Instant Synchronous Hall Switching)
  // ─────────────────────────────────────────────────────────────
  const [currentScene, setCurrentScene] = useState<SceneType>('lobby');
  const [proximityDoor, setProximityDoor] = useState<LobbyHallId | null>(null);
  const [isChunkLoading, setIsChunkLoading] = useState(false);
  const [assetLoadState, setAssetLoadState] = useState<{ active: boolean; progress: number }>({
    active: false,
    progress: 100,
  });
  const [loadingTimedOut, setLoadingTimedOut] = useState(false);

  // Reset safety timeout whenever entering a scene
  useEffect(() => {
    setLoadingTimedOut(false);
  }, [currentScene]);

  // Safety auto-hide: never allow loading pill to hang at ~99-100% or stall indefinitely
  useEffect(() => {
    const rounded = Math.round(assetLoadState.progress);
    const shouldMonitor =
      isChunkLoading || (assetLoadState.active && rounded < 100);

    if (!shouldMonitor) {
      setLoadingTimedOut(false);
      return;
    }

    const timeoutMs = rounded >= 99 ? 1500 : 6000;
    const timer = window.setTimeout(() => {
      setLoadingTimedOut(true);
      setIsChunkLoading(false);
    }, timeoutMs);

    return () => window.clearTimeout(timer);
  }, [isChunkLoading, assetLoadState.active, assetLoadState.progress]);

  // Filter artworks strictly by department for each 3D exhibition hall
  const paintingArtworks = useMemo(() => {
    const list = artworks.filter(
      (a) => a.department === 'painting' || getArtworkDepartment(a) === 'painting'
    );
    return list.length > 0 ? list : artworks.filter((a) => a.category === 'painting');
  }, [artworks]);

  const sculptureArtworks = useMemo(() => {
    const sculpts = artworks.filter(
      (a) => a.department === 'sculpture' || getArtworkDepartment(a) === 'sculpture'
    );
    return sculpts.length > 0 ? sculpts : artworks.filter((a) => a.category === 'sculpture');
  }, [artworks]);

  const mixedArtworks = useMemo(() => {
    const ceramics = artworks.filter(
      (a) => a.department === 'ceramics' || getArtworkDepartment(a) === 'ceramics'
    );
    return ceramics.length > 0 ? ceramics : artworks.filter((a) => a.category === 'ceramics');
  }, [artworks]);

  const activeArtworksList = useMemo(() => {
    switch (currentScene) {
      case 'painting':
        return paintingArtworks;
      case 'sculpture':
        return sculptureArtworks;
      case 'ceramics':
      case 'mixed':
        return mixedArtworks;
      default:
        return artworks;
    }
  }, [currentScene, paintingArtworks, sculptureArtworks, mixedArtworks, artworks]);

  // ─────────────────────────────────────────────────────────────
  // Multi-Track Ambient Audio State
  // ─────────────────────────────────────────────────────────────
  const ambientTracks: AmbientTrack[] = useMemo(() => {
    return gallerySettings?.ambientTracks && gallerySettings.ambientTracks.length > 0
      ? gallerySettings.ambientTracks
      : [
          {
            id: 'default-1',
            title: 'Museum Atelier Reverie • ئاوازی نەرمی هۆڵی پێشانگا',
            url: 'https://cdn.pixabay.com/download/audio/2022/05/27/audio_1808fbf07a.mp3?filename=meditation-impromptu-01-112196.mp3',
          },
          {
            id: 'default-2',
            title: 'Echoes of Garmian Strings • تاری کلاسیکی کوردی',
            url: 'https://cdn.pixabay.com/download/audio/2022/01/18/audio_d0a13f69d2.mp3?filename=ambient-piano-amp-strings-10711.mp3',
          },
        ];
  }, [gallerySettings]);

  const [activeTrackIndex, setActiveTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.45);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const currentTrack = ambientTracks[activeTrackIndex] || ambientTracks[0];
  const { resolvedUrl: playableAudioUrl, isLoading: isAudioResolving } = useResolvedAudioUrl(currentTrack?.url);

  // ─────────────────────────────────────────────────────────────
  // Shared Camera Navigation State (used by all hall scenes)
  // ─────────────────────────────────────────────────────────────
  const [targetZ, setTargetZ] = useState(1.8);
  const [targetX, setTargetX] = useState(0);
  const [moveDirection, setMoveDirection] = useState(0); // -1: forward, +1: backward, 0: idle
  const [targetYaw, setTargetYaw] = useState(0);
  const [targetPitch, setTargetPitch] = useState(0);
  const [focusedArtworkIndex, setFocusedArtworkIndex] = useState<number | null>(null);
  const [activeArtworkIndex, setActiveArtworkIndex] = useState(0);

  // Virtual Movement Joystick & Mobile Orientation State
  const [joystickMove, setJoystickMove] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [isLandscapePromptDismissed, setIsLandscapePromptDismissed] = useState(false);

  useEffect(() => {
    const checkDeviceOrientation = () => {
      if (typeof window === 'undefined') return;
      const touch = 'ontouchstart' in window || (navigator.maxTouchPoints && navigator.maxTouchPoints > 0);
      const isAngleLandscape =
        typeof window.orientation !== 'undefined' && Math.abs(Number(window.orientation)) === 90;
      const landscape = window.innerWidth > window.innerHeight || isAngleLandscape;
      setIsTouchDevice(Boolean(touch));
      setIsLandscape(Boolean(landscape));
    };

    checkDeviceOrientation();

    const handleOrientationChange = () => {
      checkDeviceOrientation();
      setTimeout(checkDeviceOrientation, 100);
      setTimeout(checkDeviceOrientation, 300);
      setTimeout(checkDeviceOrientation, 500);
    };

    window.addEventListener('resize', checkDeviceOrientation);
    window.addEventListener('orientationchange', handleOrientationChange);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', checkDeviceOrientation);
    }

    return () => {
      window.removeEventListener('resize', checkDeviceOrientation);
      window.removeEventListener('orientationchange', handleOrientationChange);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', checkDeviceOrientation);
      }
    };
  }, []);

  // Joystick Input Handler
  const handleJoystickMove = useCallback((vector: { x: number; y: number }) => {
    setJoystickMove(vector);
    if (Math.abs(vector.y) > 0.15) {
      setMoveDirection(vector.y > 0 ? -1 : 1);
    } else {
      setMoveDirection(0);
    }
  }, []);

  // UI Overlays & Modals
  const [selectedModalArtwork, setSelectedModalArtwork] = useState<Artwork | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);
  const [isAudioPlayerExpanded, setIsAudioPlayerExpanded] = useState(false);

  // Lock body & document scroll during pseudo-fullscreen (iOS Safari)
  useEffect(() => {
    if (isPseudoFullscreen) {
      const origOverflow = document.body.style.overflow;
      const origHtmlOverflow = document.documentElement.style.overflow;
      const origTouchAction = document.body.style.touchAction;
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';
      return () => {
        document.body.style.overflow = origOverflow;
        document.documentElement.style.overflow = origHtmlOverflow;
        document.body.style.touchAction = origTouchAction;
      };
    }
  }, [isPseudoFullscreen]);

  // Prevent accidental 60fps React re-renders when nearest artwork hasn't changed
  const handleUpdateActiveIndex = useCallback((idx: number) => {
    setActiveArtworkIndex((prev) => (prev === idx ? prev : idx));
  }, []);

  // Prevent browser bounce on touchmove ONLY (never block touchstart, so mobile taps & R3F onClick work cleanly)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const preventTouchGesture = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.closest('button') ||
          target.closest('input') ||
          target.closest('a') ||
          target.closest('[role="dialog"]') ||
          target.closest('.overflow-y-auto'))
      ) {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
    };
    el.addEventListener('touchmove', preventTouchGesture, { passive: false });
    return () => {
      el.removeEventListener('touchmove', preventTouchGesture);
    };
  }, []);

  // Drag / Look / Multi-Touch interaction state
  const isPointerDownRef = useRef(false);
  const isDraggingLookRef = useRef(false);
  const pointerStartPosRef = useRef({ x: 0, y: 0 });
  const lastPointerPosRef = useRef({ x: 0, y: 0 });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastPinchDistRef = useRef<number | null>(null);

  // Quick 45-degree turn helpers for fluid mobile and keyboard navigation
  const handleTurnLeft = useCallback(() => {
    setTargetYaw((prev) => prev + Math.PI / 4);
  }, []);

  const handleTurnRight = useCallback(() => {
    setTargetYaw((prev) => prev - Math.PI / 4);
  }, []);

  // ─────────────────────────────────────────────────────────────
  // Scene Transition: Instant Hall Switching (zero transition lock)
  // ─────────────────────────────────────────────────────────────
  const setActiveHall = useCallback((scene: SceneType) => {
    const normalized: SceneType = scene === 'mixed' ? 'ceramics' : scene;
    setTargetZ(1.8);
    setTargetX(0);
    setTargetYaw(0);
    setTargetPitch(0);
    setMoveDirection(0);
    setJoystickMove({ x: 0, y: 0 });
    setFocusedArtworkIndex(null);
    setActiveArtworkIndex(0);
    setSelectedModalArtwork(null);
    setProximityDoor(null);
    setLoadingTimedOut(false);
    setCurrentScene(normalized);
  }, []);

  const handleNavigateToScene = setActiveHall;

  const handleBackToLobby = useCallback(() => {
    setActiveHall('lobby');
  }, [setActiveHall]);

  // ─────────────────────────────────────────────────────────────
  // Audio Playback Controls
  // ─────────────────────────────────────────────────────────────
  const handleTogglePlay = useCallback(() => {
    if (!audioRef.current || !playableAudioUrl) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play()
        .then(() => setIsPlaying(true))
        .catch((e) => { console.warn('Playback error (requires user interaction)', e); setIsPlaying(false); });
    }
  }, [isPlaying, playableAudioUrl]);

  const handleNextTrack = useCallback(() => {
    setActiveTrackIndex((prev) => (prev + 1) % ambientTracks.length);
  }, [ambientTracks.length]);

  const handlePrevTrack = useCallback(() => {
    setActiveTrackIndex((prev) => (prev - 1 + ambientTracks.length) % ambientTracks.length);
  }, [ambientTracks.length]);

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (audioRef.current) audioRef.current.volume = val;
  };

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      if (isPlaying && playableAudioUrl) {
        audioRef.current.play().catch(() => {});
      }
    }
  }, [playableAudioUrl, activeTrackIndex, isPlaying, volume]);

  // ─────────────────────────────────────────────────────────────
  // Click-to-Focus (Unified Painting Linear Corridor & Sculpture Radial Rotunda)
  // ─────────────────────────────────────────────────────────────
  const handleFocusArtwork = useCallback(
    (artwork: Artwork, index: number, coords?: { x: number; y: number; z: number }) => {
      if (typeof index !== 'number' || isNaN(index)) return;
      setFocusedArtworkIndex(index);
      setActiveArtworkIndex(index);
      setMoveDirection(0);

      if (currentScene === 'painting' || currentScene === 'ceramics' || currentScene === 'mixed') {
        const artZ = -(ENTRY_BUFFER + index * SPACING_INTERVAL);
        setTargetZ(artZ);
        const isLeft = index % 2 === 0;
        setTargetYaw(isLeft ? Math.PI / 2 : -Math.PI / 2);
        setTargetPitch(currentScene === 'painting' ? 0 : -0.09);
      } else if (currentScene === 'sculpture') {
        const total = sculptureArtworks.length;
        if (total > 0) {
          const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
          // Camera looks outward toward perimeter directly at the sculpture
          const focusYaw = angle + Math.PI;
          setTargetYaw(focusYaw);
          const targetScale = typeof artwork.modelScale === 'number' && artwork.modelScale > 0 ? artwork.modelScale : 1.0;
          const targetArtY = artwork.hasPedestal !== false ? 1.04 + 0.45 * targetScale : Math.max(0.6, 0.45 * targetScale);
          const camY = artwork.hasPedestal !== false ? 1.65 : Math.max(1.35, 1.2 + 0.25 * targetScale);
          const camDist = 2.4 + (targetScale > 1 ? Math.min(2.5, (targetScale - 1) * 0.7) : 0);
          setTargetPitch(Math.atan2(targetArtY - camY, camDist));
        }
      }
    },
    [currentScene, sculptureArtworks]
  );

  const handleResetFocus = useCallback(() => {
    setFocusedArtworkIndex(null);
    setMoveDirection(0);
    if (currentScene === 'painting' || currentScene === 'ceramics' || currentScene === 'mixed') {
      setTargetYaw(0);
      setTargetPitch(0);
    } else if (currentScene === 'sculpture') {
      // Level the pitch in the circular rotunda while preserving comfortable horizontal gaze
      setTargetPitch(0);
    }
  }, [currentScene]);

  // ─────────────────────────────────────────────────────────────
  // Keyboard Navigation
  // ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedModalArtwork) {
          setSelectedModalArtwork(null);
          return;
        }
        if (focusedArtworkIndex !== null) {
          handleResetFocus();
          return;
        }
        if (currentScene !== 'lobby') {
          handleBackToLobby();
        }
        return;
      }
      if (focusedArtworkIndex !== null) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') setMoveDirection(-1);
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') setMoveDirection(1);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'w', 'W', 's', 'S'].includes(e.key)) setMoveDirection(0);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [focusedArtworkIndex, selectedModalArtwork, handleResetFocus, handleBackToLobby, currentScene]);

  // ─────────────────────────────────────────────────────────────
  // Mouse Wheel Navigation (hall scenes only)
  // ─────────────────────────────────────────────────────────────
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (currentScene === 'lobby') return;
    if (focusedArtworkIndex !== null) return;
    setTargetZ((prev) => {
      const next = prev - e.deltaY * 0.012;
      return Math.max(-200, Math.min(1.8, next));
    });
  }, [currentScene, focusedArtworkIndex]);

  // ─────────────────────────────────────────────────────────────
  // Free-Look & Multi-Touch Drag/Pinch Handlers (Optimized for Mobile)
  // ─────────────────────────────────────────────────────────────
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (currentScene === 'painting' && focusedArtworkIndex !== null) return;
    if ((e.target as HTMLElement).tagName === 'CANVAS') {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      isPointerDownRef.current = true;
      isDraggingLookRef.current = false;
      pointerStartPosRef.current = { x: e.clientX, y: e.clientY };
      lastPointerPosRef.current = { x: e.clientX, y: e.clientY };

      if (activePointersRef.current.size === 2) {
        const points = Array.from(activePointersRef.current.values());
        lastPinchDistRef.current = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Multi-touch 2-Finger Pinch-to-Zoom / Dolly on touch screens
    if (activePointersRef.current.size >= 2) {
      isDraggingLookRef.current = true;
      const points = Array.from(activePointersRef.current.values());
      const currentDist = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      if (lastPinchDistRef.current !== null) {
        const pinchDelta = currentDist - lastPinchDistRef.current;
        if (currentScene !== 'lobby') {
          setTargetZ((prev) => {
            const next = prev + pinchDelta * 0.038;
            return Math.max(-200, Math.min(1.8, next));
          });
        }
      }
      lastPinchDistRef.current = currentDist;
      return;
    }

    if (currentScene === 'painting' && focusedArtworkIndex !== null) return;

    // Only treat movement as camera drag once past tap jitter threshold (12px)
    if (!isDraggingLookRef.current) {
      const distFromStart = Math.hypot(
        e.clientX - pointerStartPosRef.current.x,
        e.clientY - pointerStartPosRef.current.y
      );
      if (distFromStart < 12) {
        return;
      }
      isDraggingLookRef.current = true;
      lastPointerPosRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    // Single-pointer rotation (fluid orbit/pan)
    const dx = e.clientX - lastPointerPosRef.current.x;
    const dy = e.clientY - lastPointerPosRef.current.y;
    lastPointerPosRef.current = { x: e.clientX, y: e.clientY };

    // Adaptive touch sensitivity: Touch screens have high pixel density and short thumb travel
    const isTouch = e.pointerType === 'touch';
    const SENSITIVITY = isTouch ? 0.0068 : 0.0035;

    setTargetYaw((prev) => prev - dx * SENSITIVITY);
    setTargetPitch((prev) => Math.max(-Math.PI / 4, Math.min(Math.PI / 4, prev - dy * SENSITIVITY)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      lastPinchDistRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      isPointerDownRef.current = false;
      isDraggingLookRef.current = false;
    }
    try {
      if ((e.target as HTMLElement)?.hasPointerCapture?.(e.pointerId)) {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      }
    } catch (_) {}
  };

  // ─────────────────────────────────────────────────────────────
  // Fullscreen API with iOS Safari Pseudo-Fullscreen Fallback
  // ─────────────────────────────────────────────────────────────
  const toggleFullscreen = useCallback(async () => {
    try {
      if (isPseudoFullscreen) {
        setIsPseudoFullscreen(false);
        setIsFullscreen(false);
        return;
      }

      const isNativeFs = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement
      );

      if (!isNativeFs) {
        if (containerRef.current?.requestFullscreen) {
          await containerRef.current.requestFullscreen();
        } else if ((containerRef.current as any)?.webkitRequestFullscreen) {
          await (containerRef.current as any).webkitRequestFullscreen();
        } else {
          // Fallback for iOS Safari (iPhone) where requestFullscreen is not supported on generic elements
          setIsPseudoFullscreen(true);
          setIsFullscreen(true);
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any)?.webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        }
        setIsPseudoFullscreen(false);
      }
    } catch (err) {
      console.warn('Native fullscreen failed or not supported, falling back to CSS pseudo-fullscreen:', err);
      // Fallback to CSS-based pseudo-fullscreen on devices like iPhone
      setIsPseudoFullscreen((prev) => !prev);
      setIsFullscreen((prev) => !prev);
    }
  }, [isPseudoFullscreen]);

  useEffect(() => {
    const handleFSChange = () => {
      const isNative = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement
      );
      if (isNative) {
        setIsFullscreen(true);
        setIsPseudoFullscreen(false);
      } else if (!isPseudoFullscreen) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFSChange);
    document.addEventListener('webkitfullscreenchange', handleFSChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFSChange);
      document.removeEventListener('webkitfullscreenchange', handleFSChange);
    };
  }, [isPseudoFullscreen]);

  // ─────────────────────────────────────────────────────────────
  // Computed values for HUD
  // ─────────────────────────────────────────────────────────────
  const currentArtwork = activeArtworksList[activeArtworkIndex] || activeArtworksList[0] || artworks[0];
  const focusedArtwork = focusedArtworkIndex !== null ? (activeArtworksList[focusedArtworkIndex] || null) : null;

  const isInHall = currentScene !== 'lobby';
  const isPaintingHall = currentScene === 'painting';

  // Painting-specific: max travel distance for progress bar
  const paintingCorridorLength = useMemo(() =>
    Math.max(30, artworks.length * SPACING_INTERVAL + ENTRY_BUFFER + 8.0),
    [artworks.length]
  );
  const maxTravelDistance = paintingCorridorLength - 7;
  const progressRatio = isPaintingHall
    ? Math.max(0, Math.min(1, (1.8 - targetZ) / maxTravelDistance))
    : 0;

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        touchAction: 'none',
        WebkitUserSelect: 'none',
        userSelect: 'none',
        WebkitTouchCallout: 'none',
        height: '100dvh',
        ...(isPseudoFullscreen
          ? {
              position: 'fixed',
              inset: 0,
              width: '100vw',
              height: '100dvh',
              zIndex: 9999,
            }
          : {}),
      }}
      className={`dark bg-[#070709] text-[#F5F3EC] overflow-hidden select-none touch-none transition-opacity duration-300 ${
        isPseudoFullscreen
          ? 'fixed inset-0 w-screen h-[100dvh] z-[9999]'
          : 'relative w-full h-[100dvh] min-h-[100dvh]'
      } ${isNavigating ? 'opacity-90' : 'opacity-100'}`}
    >
      {/* Hidden Native Audio Element for Playlist */}
      <audio ref={audioRef} src={playableAudioUrl} onEnded={handleNextTrack} preload="auto" />

      {/* ── Main 3D WebGL Canvas ── */}
      <Canvas
        camera={{ position: [0, 1.7, 1.8], fov: 55, near: 0.1, far: 100 }}
        gl={{ antialias: !isMobileViewport, alpha: false, powerPreference: 'high-performance' }}
        dpr={isMobileViewport ? [1, 1.25] : [1, 2]}
        shadows={!isMobileViewport}
        frameloop={isCanvasActive ? 'always' : 'never'}
        performance={{ min: 0.5 }}
        style={{
          touchAction: 'none',
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      >
        <CameraAndRendererResizeSync />
        <AssetProgressReporter onProgress={setAssetLoadState} />
        <Suspense fallback={<SceneChunkFallback onSuspending={setIsChunkLoading} />}>
          {/* Grand Lobby */}
          {currentScene === 'lobby' && (
            <LobbyScene
              onNavigate={setActiveHall}
              targetYaw={targetYaw}
              targetPitch={targetPitch}
              moveDirection={moveDirection}
              moveVector={joystickMove}
              onProximityDoorChange={setProximityDoor}
            />
          )}

          {/* Painting Hall */}
          {currentScene === 'painting' && (
            <PaintingScene
              artworks={paintingArtworks}
              locale={locale}
              targetZ={targetZ}
              targetX={targetX}
              moveVector={joystickMove}
              moveDirection={moveDirection}
              targetYaw={targetYaw}
              targetPitch={targetPitch}
              focusedArtworkIndex={focusedArtworkIndex}
              onUpdateTargetZ={setTargetZ}
              onUpdateTargetX={setTargetX}
              onUpdateActiveIndex={handleUpdateActiveIndex}
              onFocusArtwork={handleFocusArtwork}
              onOpenModal={(item) => setSelectedModalArtwork(item)}
            />
          )}

          {/* Sculpture Hall */}
          {currentScene === 'sculpture' && (
            <SculptureScene
              artworks={sculptureArtworks}
              locale={locale}
              targetZ={targetZ}
              moveVector={joystickMove}
              moveDirection={moveDirection}
              targetYaw={targetYaw}
              targetPitch={targetPitch}
              focusedArtworkIndex={focusedArtworkIndex}
              onUpdateTargetZ={setTargetZ}
              onUpdateActiveIndex={handleUpdateActiveIndex}
              onFocusArtwork={handleFocusArtwork}
              onOpenModal={(item) => setSelectedModalArtwork(item)}
            />
          )}

          {/* Ceramics Hall */}
          {(currentScene === 'ceramics' || currentScene === 'mixed') && (
            <MixedScene
              artworks={mixedArtworks}
              locale={locale}
              targetZ={targetZ}
              targetX={targetX}
              moveVector={joystickMove}
              moveDirection={moveDirection}
              targetYaw={targetYaw}
              targetPitch={targetPitch}
              focusedArtworkIndex={focusedArtworkIndex}
              onUpdateTargetZ={setTargetZ}
              onUpdateTargetX={setTargetX}
              onUpdateActiveIndex={handleUpdateActiveIndex}
              onFocusArtwork={handleFocusArtwork}
              onOpenModal={(item) => setSelectedModalArtwork(item)}
            />
          )}
        </Suspense>
      </Canvas>

      {/* ── Non-Blocking Scene Transition & Progressive Asset Loading HUD ── */}
      {!loadingTimedOut &&
        (isChunkLoading ||
          (assetLoadState.active && Math.round(assetLoadState.progress) < 100)) && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 pointer-events-none flex flex-col items-center">
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#0e0e12]/90 border border-gold/35 shadow-gold-glow backdrop-blur-xl min-w-[220px]">
              <Loader2 className="w-4 h-4 text-gold animate-spin shrink-0" />
              <div className="flex flex-col flex-1 gap-1 min-w-0">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-parchment-pure">
                  <span className="truncate">
                    {locale === 'ckb'
                      ? 'بارکردنی هۆڵی سێ ڕەهەندی...'
                      : locale === 'ar'
                      ? 'جاري تحميل القاعة...'
                      : 'Loading 3D Gallery...'}
                  </span>
                  <span className="text-gold font-mono text-[10px]">
                    {isChunkLoading ? '...' : `${Math.round(assetLoadState.progress)}%`}
                  </span>
                </div>
                <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-gold via-amber-400 to-amber-500 transition-all duration-200"
                    style={{
                      width: `${isChunkLoading ? 35 : Math.max(12, Math.round(assetLoadState.progress))}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

      {/* ── Top Minimal HUD Controls + Compact Hall-Switcher Pills ── */}
      <header className="absolute top-0 inset-x-0 p-2.5 sm:p-5 flex items-start sm:items-center justify-between gap-2 pointer-events-none z-30">
        {/* Top Start: Compact Hall Switcher Pills for Reliable Instant Entry */}
        <nav
          aria-label="Virtual Exhibition Halls"
          className="flex flex-wrap items-center gap-1 sm:gap-1.5 pointer-events-auto max-w-[calc(100vw-155px)] sm:max-w-none"
        >
          {(
            [
              {
                id: 'lobby' as SceneType,
                label: locale === 'ckb' ? 'دەروازە' : locale === 'ar' ? 'البوابة' : 'Lobby',
              },
              {
                id: 'painting' as SceneType,
                label: locale === 'ckb' ? 'شێوەکاری' : locale === 'ar' ? 'الرسم' : 'Painting',
              },
              {
                id: 'sculpture' as SceneType,
                label: locale === 'ckb' ? 'پەیکەرسازی' : locale === 'ar' ? 'النحت' : 'Sculpture',
              },
              {
                id: 'ceramics' as SceneType,
                label: locale === 'ckb' ? 'سیرامیک' : locale === 'ar' ? 'السيراميك' : 'Ceramics',
              },
            ] as const
          ).map((hall) => {
            const isActive =
              currentScene === hall.id || (hall.id === 'ceramics' && currentScene === 'mixed');
            return (
              <button
                key={hall.id}
                type="button"
                onClick={() => setActiveHall(hall.id)}
                className={`px-2.5 py-1.5 sm:px-3.5 sm:py-1.5 rounded-full border text-[10px] sm:text-xs font-bold backdrop-blur-md transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-gold/25 text-gold border-gold shadow-gold-glow-sm'
                    : 'bg-black/60 text-white/80 hover:text-gold border-white/15 hover:border-gold/50'
                }`}
              >
                {hall.label}
              </button>
            );
          })}
        </nav>

        {/* Top Right Action Controls: Audio, Fullscreen, Back to Lobby, and Minimal Exit */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          {/* Audio toggle */}
          <button
            onClick={handleTogglePlay}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-all active:scale-95 shadow-glass-pill backdrop-blur-md cursor-pointer ${
              isPlaying
                ? 'bg-gold/20 text-gold border-gold/60 shadow-gold-glow-sm'
                : 'bg-black/60 text-white/70 hover:text-white border-white/10 hover:border-gold/50'
            }`}
            title={isPlaying ? 'بێدەنگکردن' : 'لێدانی مۆسیقا'}
          >
            {isPlaying ? <Volume2 className="w-4 h-4 text-gold" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Fullscreen toggle */}
          <button
            onClick={toggleFullscreen}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/60 hover:bg-gold/20 active:bg-gold/30 active:scale-95 border border-gold/40 hover:border-gold flex items-center justify-center text-white hover:text-gold transition-all shadow-glass-pill backdrop-blur-md cursor-pointer"
            title={isFullscreen ? 'دەرچوون لە پڕاوپڕکردن' : 'پڕاوپڕکردنی پەردە'}
          >
            {isFullscreen ? <Minimize className="w-4 h-4 text-gold" /> : <Maximize className="w-4 h-4" />}
          </button>

          {/* Minimal Back to Lobby Button (icon only, when inside a hall) */}
          {isInHall && (
            <button
              onClick={handleBackToLobby}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/60 hover:bg-gold/20 active:bg-gold/30 active:scale-95 border border-gold/40 hover:border-gold flex items-center justify-center text-gold transition-all shadow-glass-pill backdrop-blur-md cursor-pointer"
              title={locale === 'ckb' ? 'گەڕانەوە بۆ دەروازەی سەرەکی' : 'Back to Grand Lobby'}
            >
              {isChunkLoading ? (
                <Loader2 className="w-4 h-4 text-gold animate-spin" />
              ) : (
                <DoorOpen className="w-4 h-4" />
              )}
            </button>
          )}

          {/* Minimal Exit / Return to Archive Icon Button */}
          <button
            type="button"
            onClick={() => navigateTo('/')}
            onMouseEnter={() => prefetch('/')}
            onPointerDown={() => prefetch('/')}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/60 hover:bg-red-500/20 active:bg-red-500/30 active:scale-95 border border-white/15 hover:border-red-400/50 flex items-center justify-center text-white/80 hover:text-red-400 transition-all shadow-glass-pill backdrop-blur-md cursor-pointer"
            title={locale === 'ckb' ? 'دەرچوون لە گەشتی سێ ڕەهەندی' : locale === 'ar' ? 'الخروج للجولة' : 'Exit Virtual Tour'}
          >
            {isExitingToHome ? (
              <Loader2 className="w-4 h-4 text-gold animate-spin" />
            ) : (
              <X className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* ── Collapsible Ambient Multi-Track Media Player ── */}
      {!isAudioPlayerExpanded ? (
        /* ── Compact Floating Audio Trigger Button ── */
        <button
          type="button"
          onClick={() => setIsAudioPlayerExpanded(true)}
          className={`fixed ${
            isTouchDevice
              ? 'top-24 start-3 sm:start-6'
              : 'bottom-[max(5rem,calc(env(safe-area-inset-bottom)+4.25rem))] md:bottom-6 start-3 sm:start-6'
          } z-35 pointer-events-auto w-10 h-10 sm:w-11 sm:h-11 rounded-full border flex items-center justify-center shadow-[0_8px_25px_rgba(0,0,0,0.85)] backdrop-blur-2xl transition-all active:scale-90 cursor-pointer group ${
            isPlaying
              ? 'bg-black/90 border-gold/70 text-gold shadow-gold-glow-sm hover:border-gold hover:shadow-gold-glow'
              : 'bg-black/80 border-white/15 text-white/70 hover:text-gold hover:border-gold/40'
          }`}
          title={
            locale === 'ckb'
              ? `مۆسیقای باکگراوند: ${currentTrack?.title || ''}`
              : locale === 'ar'
              ? `الموسيقى: ${currentTrack?.title || ''}`
              : `Audio Guide: ${currentTrack?.title || ''}`
          }
          aria-label="Open Audio Player"
        >
          <Music className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform group-hover:scale-110 ${isPlaying ? 'text-gold animate-pulse' : ''}`} />

          {/* Active audio pulsating indicator badge */}
          {isPlaying && (
            <span className="absolute -top-1 -end-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-gold opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-gradient-to-r from-gold to-amber-500 border border-obsidian" />
            </span>
          )}
        </button>
      ) : (
        /* ── Expanded Full Media Player Card with Minimize/Close Button ── */
        <div
          className={`fixed ${
            isTouchDevice
              ? 'top-24 start-3 sm:start-6'
              : 'bottom-[max(5rem,calc(env(safe-area-inset-bottom)+4.25rem))] md:bottom-6 start-3 sm:start-6'
          } z-50 pointer-events-auto max-w-[280px] sm:max-w-sm w-[calc(100vw-24px)] transition-all animate-in fade-in zoom-in-95 duration-200`}
        >
          <div className="p-3 sm:p-4 rounded-2xl bg-black/95 border border-gold/60 shadow-[0_20px_50px_rgba(0,0,0,0.95)] backdrop-blur-2xl flex flex-col gap-2.5 transition-all">
            {/* Header with Title and Close Button */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 transition-all ${
                    isPlaying
                      ? 'bg-gold/20 text-gold border-gold/60 shadow-gold-glow-sm'
                      : 'bg-white/5 text-museum-secondary border-white/10'
                  }`}
                >
                  <Music className={`w-3.5 h-3.5 ${isPlaying ? 'animate-pulse text-gold' : ''}`} />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-[10px] font-mono text-gold uppercase tracking-wider truncate">
                    {locale === 'ckb' ? 'مۆسیقای باکگراوند' : locale === 'ar' ? 'موسيقى المعرض' : 'Ambient Music'} • {activeTrackIndex + 1}/{ambientTracks.length}
                  </span>
                  {isAudioResolving && <span className="text-[9px] font-mono text-gold animate-pulse">Loading...</span>}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isPlaying && (
                  <div className="flex items-center gap-0.5 me-1">
                    <span className="w-0.5 h-2 bg-gold animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-0.5 h-3 bg-gold animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-0.5 h-2 bg-gold animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                )}
                {/* Minimize / Close Button */}
                <button
                  type="button"
                  onClick={() => setIsAudioPlayerExpanded(false)}
                  className="p-1 rounded-lg text-white/60 hover:text-gold hover:bg-gold/15 active:scale-95 transition-all cursor-pointer"
                  title={locale === 'ckb' ? 'داخستنی پەنجەرە' : locale === 'ar' ? 'تصغير' : 'Minimize Audio Player'}
                  aria-label="Close Audio Player"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Track Title */}
            <h4 className="text-xs font-bold text-parchment-pure truncate font-serif px-0.5" title={currentTrack?.title}>
              {currentTrack?.title || 'Ambient Track'}
            </h4>

            {/* Player Controls & Volume Slider */}
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handlePrevTrack}
                  className="p-1.5 rounded-lg hover:bg-gold/15 text-museum-secondary hover:text-gold transition-colors cursor-pointer active:scale-95"
                  title="Previous Track"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleTogglePlay}
                  className="w-7 h-7 rounded-full bg-gradient-to-r from-gold via-amber-400 to-amber-500 text-obsidian flex items-center justify-center shadow-gold-glow-sm hover:shadow-gold-glow transition-all active:scale-90 cursor-pointer"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5 fill-obsidian" /> : <Play className="w-3.5 h-3.5 fill-obsidian ms-0.5" />}
                </button>
                <button
                  onClick={handleNextTrack}
                  className="p-1.5 rounded-lg hover:bg-gold/15 text-museum-secondary hover:text-gold transition-colors cursor-pointer active:scale-95"
                  title="Next Track"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <Volume2 className="w-3 h-3 text-gold/80 shrink-0" />
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={volume}
                  onChange={handleVolumeChange}
                  className="w-16 sm:w-20 h-1 bg-white/20 rounded-full accent-gold cursor-pointer"
                  title={`Volume: ${Math.round(volume * 100)}%`}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Bottom Center HUD: Nav Pad + Artwork Card (shown only in halls) ── */}
      {isInHall && (
        <footer className="fixed bottom-3 sm:bottom-4 inset-x-2 sm:inset-x-4 pointer-events-none z-30 flex flex-col items-center gap-2 max-w-sm sm:max-w-md mx-auto w-full">
          {/* Active / Focused Artwork Pill Card (Strictly conditional: ONLY visible when an artwork is clicked/focused) */}
          {(isPaintingHall || currentScene === 'sculpture' || currentScene === 'ceramics' || currentScene === 'mixed') && Boolean(focusedArtwork) && focusedArtwork && (
            <div className="pointer-events-auto px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-black/85 border border-gold/40 hover:border-gold/70 shadow-[0_10px_35px_rgba(0,0,0,0.85)] backdrop-blur-xl flex items-center gap-2.5 sm:gap-3 transition-all max-w-sm sm:max-w-md w-full justify-between animate-fade-in">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="relative w-9 h-9 sm:w-11 sm:h-11 rounded-lg overflow-hidden border border-gold/50 shrink-0 bg-black">
                  <SafeImage
                    src={focusedArtwork.imageUrl}
                    alt={focusedArtwork.title[locale] || focusedArtwork.title.en}
                    fill
                    className="object-contain"
                  />
                </div>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[8px] sm:text-[9px] font-bold bg-gold/20 text-gold border border-gold/40">
                      <Crosshair className="w-2.5 h-2.5" />
                      <span>{locale === 'ckb' ? 'سەرنجدراو' : 'Focused'}</span>
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-gold font-mono uppercase tracking-wider truncate">
                      {getArtworkDepartmentLabel(focusedArtwork.departmentLabel || focusedArtwork.department, locale)} • {focusedArtwork.year}
                    </span>
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-parchment-pure truncate font-serif mt-0.5">
                    {focusedArtwork?.title?.[locale] || focusedArtwork?.title?.ckb || focusedArtwork?.title?.en || ''}
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  onClick={handleResetFocus}
                  className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full bg-white/10 hover:bg-gold/20 text-white hover:text-gold border border-white/15 hover:border-gold/50 text-[10px] sm:text-xs font-mono transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                  title="Close panel"
                >
                  <X className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  <span className="font-sans font-medium">
                    {locale === 'ckb' ? 'داخستن' : locale === 'ar' ? 'إلغاء' : 'Close'}
                  </span>
                </button>
                <button
                  onClick={() => setSelectedModalArtwork(focusedArtwork)}
                  className="px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-gradient-to-r from-gold via-amber-400 to-amber-500 text-obsidian text-[11px] sm:text-xs font-bold flex items-center gap-1 shadow-gold-glow-sm hover:shadow-gold-glow transition-all cursor-pointer"
                >
                  <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-obsidian" />
                  <span>{locale === 'ckb' ? 'وردەکاری' : locale === 'ar' ? 'معاينة' : 'Inspect'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Desktop Only Navigation Controls (Old clunky buttons are removed on mobile/touch, where Dual Joysticks take over) */}
          {!isTouchDevice && (
            <div className="pointer-events-auto hidden md:flex items-center justify-center gap-2 select-none">
              <button
                type="button"
                onClick={handleTurnLeft}
                className="w-10 h-10 rounded-xl bg-black/80 hover:bg-gold/20 active:bg-gold/30 border border-gold/40 hover:border-gold flex items-center justify-center text-gold shadow-art-card backdrop-blur-xl transition-all cursor-pointer"
                title="Turn Left 45°"
              >
                <RotateCcw className="w-4 h-4 text-gold" />
              </button>

              <button
                disabled={isPaintingHall && focusedArtworkIndex !== null}
                onClick={() => {
                  if (isPaintingHall && focusedArtworkIndex !== null) return;
                  setTargetZ((prev) => Math.min(1.8, prev + 2.5));
                }}
                className="px-4 py-2 rounded-xl bg-black/80 hover:bg-gold/20 border border-gold/40 text-parchment-pure shadow-art-card backdrop-blur-xl flex items-center gap-1.5 cursor-pointer text-xs font-bold"
              >
                <ArrowDown className="w-3.5 h-3.5 text-gold" />
                <span>{locale === 'ckb' ? 'دواوە' : 'Back'}</span>
              </button>

              <button
                onClick={handleResetFocus}
                className="w-10 h-10 rounded-xl bg-black/80 hover:bg-gold/20 border border-gold/40 hover:border-gold flex items-center justify-center text-gold shadow-art-card backdrop-blur-xl transition-all cursor-pointer"
                title="Recenter View"
              >
                <Compass className="w-4 h-4 text-gold" />
              </button>

              <button
                disabled={isPaintingHall && focusedArtworkIndex !== null}
                onClick={() => {
                  if (isPaintingHall && focusedArtworkIndex !== null) return;
                  setTargetZ((prev) => Math.max(-200, prev - 2.5));
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-gold/30 to-amber-900/35 border border-gold/60 text-gold-light backdrop-blur-xl flex items-center gap-1.5 cursor-pointer text-xs font-bold"
              >
                <ArrowUp className="w-3.5 h-3.5 text-gold" />
                <span>{locale === 'ckb' ? 'پێشەوە' : 'Forward'}</span>
              </button>

              <button
                type="button"
                onClick={handleTurnRight}
                className="w-10 h-10 rounded-xl bg-black/80 hover:bg-gold/20 active:bg-gold/30 border border-gold/40 hover:border-gold flex items-center justify-center text-gold shadow-art-card backdrop-blur-xl transition-all cursor-pointer"
                title="Turn Right 45°"
              >
                <RotateCw className="w-4 h-4 text-gold" />
              </button>
            </div>
          )}

          {/* Guidance hint + Progress bar (Painting hall only) */}
          <div className="flex flex-col items-center gap-1 w-full max-w-sm sm:max-w-md">
            {!isTouchDevice && (
              <div className="hidden md:flex items-center gap-1.5 text-[10px] text-white/50 font-mono text-center">
                <Move className="w-3 h-3 text-gold shrink-0" />
                <span>
                  {locale === 'ckb'
                    ? 'W/A/S/D یان دوگمەکانی تەختەکلیل بۆ ڕۆیشتن • ڕاکێشانی ماوس بۆ سەیرکردن'
                    : 'W/A/S/D or Arrow Keys to Walk • Click & Drag Mouse to Look'}
                </span>
              </div>
            )}
            {isPaintingHall && (
              <div className="w-full flex flex-col gap-1 px-1">
                <div className="w-full h-1 sm:h-1.5 rounded-full bg-white/10 overflow-hidden relative shadow-inner">
                  <div
                    className="h-full bg-gradient-to-r from-gold via-amber-400 to-amber-600 transition-all duration-150"
                    style={{ width: `${Math.round(progressRatio * 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between w-full text-[9px] font-mono text-white/40 px-0.5">
                  <span>{locale === 'ckb' ? 'دەروازەی پێشانگا' : 'Grand Entrance'}</span>
                  <span className="text-gold font-bold">{Math.round(progressRatio * 100)}%</span>
                  <span>{locale === 'ckb' ? 'کۆتایی هۆڵ' : 'Rotunda End'}</span>
                </div>
              </div>
            )}
          </div>
        </footer>
      )}

      {/* Lobby quick-enter button + guidance hint when in lobby */}
      {!isInHall && (() => {
        let normalizedYaw = targetYaw % (Math.PI * 2);
        if (normalizedYaw > Math.PI) normalizedYaw -= Math.PI * 2;
        if (normalizedYaw < -Math.PI) normalizedYaw += Math.PI * 2;

        // Proximity walk-in takes precedence if within ~1.8m of a door; otherwise match camera aim.
        const resolvedId: LobbyHallId =
          proximityDoor ??
          (normalizedYaw > 0.35
            ? 'sculpture'
            : normalizedYaw < -0.35
            ? 'ceramics'
            : 'painting');

        const hallLabels: Record<LobbyHallId, string> = {
          painting:
            locale === 'ckb'
              ? 'چوونەژوورەوە بۆ بەشی وێنەکێشان'
              : locale === 'ar'
              ? 'الدخول إلى قاعة الرسم'
              : 'Enter Painting Hall',
          sculpture:
            locale === 'ckb'
              ? 'چوونەژوورەوە بۆ بەشی پەیکەرسازی'
              : locale === 'ar'
              ? 'الدخول إلى قاعة النحت'
              : 'Enter Sculpture Hall',
          ceramics:
            locale === 'ckb'
              ? 'چوونەژوورەوە بۆ بەشی سیرامیک'
              : locale === 'ar'
              ? 'الدخول إلى قاعة السيراميك'
              : 'Enter Ceramics Hall',
        };

        return (
          <div className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 w-full max-w-sm sm:max-w-md flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveHall(resolvedId)}
              className={`pointer-events-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-gold via-amber-400 to-amber-500 text-obsidian font-bold text-xs sm:text-sm shadow-gold-glow hover:shadow-gold-glow-lg active:scale-95 transition-all cursor-pointer ${
                proximityDoor ? 'ring-2 ring-white/80 scale-105' : ''
              }`}
            >
              <DoorOpen className="w-4 h-4 text-obsidian shrink-0" />
              <span>{hallLabels[resolvedId]}</span>
            </button>

            <div className="flex items-center gap-2 px-4 py-1.5 sm:px-5 sm:py-2 rounded-full bg-black/75 border border-gold/30 shadow-[0_8px_30px_rgba(0,0,0,0.85)] backdrop-blur-xl text-[10px] sm:text-[11px] text-white/70 font-mono text-center">
              <Move className="w-3 h-3 text-gold shrink-0" />
              <span>
                {locale === 'ckb'
                  ? 'ڕاکێشان بۆ سەیرکردن • کلیک لە دەروازەکان بکە یان دوگمەکە دابگرە'
                  : locale === 'ar'
                  ? 'اسحب للنظر • انقر على الأبواب أو زر الدخول'
                  : 'Drag to Look • Tap Doors or Quick-Enter Button'}
              </span>
            </div>
          </div>
        );
      })()}

      {/* ── Curatorial Artwork Inspection Modal (Painting hall) ── */}
      {selectedModalArtwork && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-xl animate-fade-in">
          <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-gradient-to-b from-obsidian-surface via-obsidian-surface/95 to-obsidian border border-gold/40 shadow-[0_25px_60px_rgba(212,175,55,0.2)] p-6 sm:p-10 flex flex-col md:flex-row gap-8">
            <button
              onClick={() => setSelectedModalArtwork(null)}
              className="absolute top-5 end-5 w-10 h-10 rounded-full bg-white/5 hover:bg-gold/20 border border-white/10 hover:border-gold/50 flex items-center justify-center text-white hover:text-gold transition-all z-10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Artwork Preview */}
            <div className="relative w-full md:w-1/2 aspect-square sm:aspect-[4/3] md:aspect-auto rounded-2xl overflow-hidden border border-gold/30 bg-black shrink-0">
              <SafeImage
                src={selectedModalArtwork.imageUrl}
                alt={selectedModalArtwork.title[locale] || selectedModalArtwork.title.en}
                fill
                className="object-contain"
              />
              {selectedModalArtwork.has3DModel && (
                <div className="absolute top-3 start-3 px-3 py-1 rounded-full bg-black/80 backdrop-blur-md text-xs font-bold text-gold border border-gold/40 flex items-center gap-1.5">
                  <Box className="w-3.5 h-3.5 animate-spin-slow" />
                  <span>3D / Photogrammetry Available</span>
                </div>
              )}
            </div>

            {/* Curatorial Details */}
            <div className="flex flex-col justify-between flex-1 gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="px-3 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-gold/15 text-gold border border-gold/30">
                    {selectedModalArtwork?.categoryLabel?.[locale] || selectedModalArtwork?.categoryLabel?.ckb || selectedModalArtwork?.categoryLabel?.en || ''}
                  </span>
                  <span className="px-3 py-0.5 rounded-full text-[10px] font-mono text-white/50 bg-white/5 border border-white/10">
                    {selectedModalArtwork?.year}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-parchment-pure font-serif">
                  {selectedModalArtwork?.title?.[locale] || selectedModalArtwork?.title?.ckb || selectedModalArtwork?.title?.en || ''}
                </h2>
                <div className="flex items-center gap-2 text-xs text-gold mt-1.5 font-medium">
                  <span>{selectedModalArtwork?.artist?.[locale] || selectedModalArtwork?.artist?.ckb || selectedModalArtwork?.artist?.en || ''}</span>
                  <span>•</span>
                  <span className="text-museum-secondary">
                    {getArtworkDepartmentLabel(selectedModalArtwork?.departmentLabel || selectedModalArtwork?.department, locale)}
                  </span>
                </div>
                <p className="mt-4 text-xs sm:text-sm text-museum-secondary leading-relaxed line-clamp-4">
                  {selectedModalArtwork?.description?.[locale] || selectedModalArtwork?.description?.ckb || selectedModalArtwork?.description?.en || ''}
                </p>
                <div className="mt-4 pt-4 border-t border-museum-divider/60 grid grid-cols-2 gap-3 text-xs font-mono text-museum-caption">
                  <div>
                    <span className="block text-[10px] text-white/40 uppercase">Medium</span>
                    <span className="text-parchment truncate block">{selectedModalArtwork?.medium?.[locale] || selectedModalArtwork?.medium?.ckb || selectedModalArtwork?.medium?.en || ''}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-white/40 uppercase">Dimensions</span>
                    <span className="text-parchment truncate block">{selectedModalArtwork.dimensions}</span>
                  </div>
                </div>
              </div>
              <div className="pt-4 border-t border-museum-divider flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigateTo(`/artworks/${selectedModalArtwork.slug}`)}
                  onMouseEnter={() => prefetch(`/artworks/${selectedModalArtwork.slug}`)}
                  onPointerDown={() => prefetch(`/artworks/${selectedModalArtwork.slug}`)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-gold via-amber-400 to-amber-500 text-obsidian font-bold text-xs sm:text-sm shadow-gold-glow hover:shadow-gold-glow-lg active:scale-95 transition-all cursor-pointer"
                >
                  {navigatingHref === `/artworks/${selectedModalArtwork.slug}` ? (
                    <>
                      <Loader2 className="w-4 h-4 text-obsidian animate-spin" />
                      <span>{locale === 'ckb' ? 'دەکرێتەوە...' : 'Opening...'}</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {locale === 'ckb' ? 'لاپەڕەی تەواوی شاکارەکە' : locale === 'ar' ? 'عرض الصفحة الكاملة للعمل' : 'View Masterwork Page'}
                      </span>
                      <ExternalLink className="w-4 h-4" />
                    </>
                  )}
                </button>
                <button
                  onClick={() => setSelectedModalArtwork(null)}
                  className="px-5 py-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-semibold active:scale-95 transition-all cursor-pointer"
                >
                  {locale === 'ckb' ? 'داخستن' : locale === 'ar' ? 'إغلاق' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Landscape Orientation Recommendation Prompt for Mobile Viewports ── */}
      <LandscapeOrientationPrompt
        locale={locale}
        isDismissed={isLandscapePromptDismissed}
        onDismiss={() => setIsLandscapePromptDismissed(true)}
      />

      {/* ── Mobile Left Movement Virtual Joystick (Look via direct 1-finger touch-drag) ── */}
      {isTouchDevice && (isLandscape || isLandscapePromptDismissed) && (
        <DualVirtualJoysticks
          onMoveChange={handleJoystickMove}
          locale={locale}
        />
      )}
    </div>
  );
}
