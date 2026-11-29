'use client';

import React, { useEffect, useMemo, useRef, useState, Suspense } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useResolvedMediaUrl } from '@/hooks/useResolvedMediaUrl';
import { withCacheBust } from '@/lib/cacheBust';
import { toSameOriginMediaUrl } from '@/lib/mediaStorage';

// Configure Google Draco wasm decoder CDN once for compressed .glb models
if (typeof window !== 'undefined') {
  try {
    useGLTF.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.5/');
  } catch (_) {}
}

/**
 * Error Boundary per 3D model so an unreachable/corrupt GLB cleanly renders fallback
 * without blocking or crashing the rest of the exhibition room.
 */
export class ModelErrorBoundary extends React.Component<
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
    console.warn('[3D Model] Failed to load model, rendering fallback:', error);
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

// Shared singleton soft radial contact shadow texture (zero per-mesh shadow map overhead)
let sharedShadowTexture: THREE.CanvasTexture | null = null;

function getSharedContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (sharedShadowTexture) return sharedShadowTexture;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(20, 14, 10, 0.55)');
  grad.addColorStop(0.45, 'rgba(20, 14, 10, 0.28)');
  grad.addColorStop(0.8, 'rgba(20, 14, 10, 0.06)');
  grad.addColorStop(1, 'rgba(20, 14, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  sharedShadowTexture = tex;
  return tex;
}

/**
 * Lightweight baked radial contact shadow disc for pedestals & objects.
 * Replaces expensive real-time castShadow passes for steady 60fps mobile rendering.
 */
export function PedestalContactShadow({
  position = [0, 0.004, 0],
  radius = 0.72,
  opacity = 0.75,
}: {
  position?: [number, number, number];
  radius?: number;
  opacity?: number;
}) {
  const shadowTex = useMemo(() => getSharedContactShadowTexture(), []);

  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <planeGeometry args={[radius * 2, radius * 2]} />
      <meshBasicMaterial
        map={shadowTex}
        transparent
        opacity={opacity}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

/**
 * Hook that coordinates proximity + staggered loading so the closest 3-4 models
 * stream immediately while further items stagger gently as the visitor approaches.
 */
export function useStaggeredProximityLoad({
  isClose,
  isFocused,
  priorityRank,
  immediateCount = 4,
}: {
  isClose: boolean;
  isFocused: boolean;
  priorityRank: number;
  immediateCount?: number;
}): boolean {
  const [staggerReady, setStaggerReady] = useState(
    () => isFocused || priorityRank < immediateCount
  );

  useEffect(() => {
    if (staggerReady) return;
    if (isFocused || (isClose && priorityRank < immediateCount)) {
      setStaggerReady(true);
      return;
    }
    if (!isClose) return;

    const delayMs = Math.min(1100, Math.max(120, (priorityRank - immediateCount + 1) * 180));
    const timer = window.setTimeout(() => {
      setStaggerReady(true);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [isClose, isFocused, priorityRank, immediateCount, staggerReady]);

  return isFocused || (isClose && staggerReady);
}

/**
 * Releases drei GLTF cache entries and GPU buffers when leaving a 3D hall
 * so mobile Safari / Chrome reclaim VRAM cleanly across room switches.
 */
export function clearHallGLBCache(rawUrls: Array<string | undefined>) {
  rawUrls.forEach((raw) => {
    const resolved = toSameOriginMediaUrl(raw);
    if (!resolved) return;
    try {
      useGLTF.clear(withCacheBust(resolved));
    } catch (_) {}
  });
}

function LoadedGLBMesh({
  url,
  scaleMultiplier = 1.0,
  targetBoxSize = 0.85,
}: {
  url: string;
  scaleMultiplier?: number;
  targetBoxSize?: number;
}) {
  // Enable both Draco (true) and Meshopt (true) decompression
  const bustedUrl = withCacheBust(url);
  const { scene } = useGLTF(bustedUrl, true, true);
  const animGroupRef = useRef<THREE.Group>(null);
  const revealProgressRef = useRef(0);

  const { cloned, finalScale } = useMemo(() => {
    const clone = scene.clone(true);

    // Strip real-time shadow casting on high-poly child meshes for mobile 60fps
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
      }
    });

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z);
    const base = maxDim > 0 ? targetBoxSize / maxDim : 1;
    const computedScale = base * scaleMultiplier;

    // Center horizontally and align base directly onto Y = 0
    clone.position.x = -center.x;
    clone.position.y = -box.min.y;
    clone.position.z = -center.z;

    return {
      cloned: clone,
      finalScale: computedScale,
    };
  }, [scene, scaleMultiplier, targetBoxSize]);

  // Smooth scale-in reveal when model finishes streaming
  useFrame((_, delta) => {
    if (!animGroupRef.current) return;
    if (revealProgressRef.current < 0.999) {
      const safeDelta = Number.isFinite(delta) && delta > 0 ? Math.min(delta, 0.1) : 0.016;
      revealProgressRef.current = THREE.MathUtils.damp(revealProgressRef.current, 1, 9.0, safeDelta);
      const s = finalScale * (0.82 + 0.18 * revealProgressRef.current);
      animGroupRef.current.scale.set(s, s, s);
    }
  });

  // Dispose geometries and materials on unmount to prevent mobile WebGL memory buildup
  useEffect(() => {
    revealProgressRef.current = 0;
    if (animGroupRef.current) {
      const startScale = finalScale * 0.82;
      animGroupRef.current.scale.set(startScale, startScale, startScale);
    }

    return () => {
      cloned.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose?.();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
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
  }, [cloned, finalScale]);

  return (
    <group ref={animGroupRef} scale={[finalScale * 0.82, finalScale * 0.82, finalScale * 0.82]}>
      <primitive object={cloned} raycast={() => null} />
    </group>
  );
}

/**
 * Self-contained GLB renderer with per-model <Suspense>, Draco/Meshopt decompression,
 * and automatic fallback on load failure.
 */
export function SmartGLBModel({
  url,
  scaleMultiplier = 1.0,
  targetBoxSize = 0.85,
  fallback,
}: {
  url: string;
  scaleMultiplier?: number;
  targetBoxSize?: number;
  fallback: React.ReactNode;
}) {
  const { resolvedUrl, isLoading, error } = useResolvedMediaUrl(url);

  if (isLoading || !resolvedUrl || error) {
    return <>{fallback}</>;
  }

  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <LoadedGLBMesh
          url={resolvedUrl}
          scaleMultiplier={scaleMultiplier}
          targetBoxSize={targetBoxSize}
        />
      </Suspense>
    </ModelErrorBoundary>
  );
}
