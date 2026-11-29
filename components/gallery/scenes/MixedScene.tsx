'use client';

import React, { useEffect, useMemo, useRef, useState, useCallback, Suspense } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { Artwork, getArtworkDepartment } from '@/data/artworks';
import { InstituteEndWallLogo, GalleryWelcomeSign, GalleryWelcomeOverheadArch } from '@/components/gallery/GalleryBranding';
import { withCacheBust } from '@/lib/cacheBust';
import { toSameOriginMediaUrl } from '@/lib/mediaStorage';
import {
  SmartGLBModel,
  PedestalContactShadow,
  useStaggeredProximityLoad,
  clearHallGLBCache,
} from './SmartGLBModel';

// --- Spatial Constants (Signature Warm Ceramics Pavilion) ---
const CORRIDOR_WIDTH = 6.8;
const CORRIDOR_HEIGHT = 4.4;
const SPACING_INTERVAL = 5.5;
const ENTRY_BUFFER = 5.0;
const EXIT_BUFFER = 8.0;
const WALKING_SPEED = 7.5;
const PEDESTAL_TOP_Y = 1.02;
const PEDESTAL_X_OFFSET = CORRIDOR_WIDTH / 2 - 1.18;

// --- Shared Free-Look Camera Rig with Velocity Damping & Focus Tracking ---
interface FreeLookRigProps {
  targetZ: number;
  moveDirection: number;
  targetYaw: number;
  targetPitch: number;
  maxTravelDistance: number;
  onUpdateTargetZ: (z: number) => void;
  onUpdateActiveIndex: (index: number) => void;
  totalItems: number;
  isFocused: boolean;
  targetX?: number;
  moveVector?: { x: number; y: number };
  onUpdateTargetX?: (x: number) => void;
}

function FreeLookCameraRig({
  targetZ,
  moveDirection,
  targetYaw,
  targetPitch,
  maxTravelDistance,
  onUpdateTargetZ,
  onUpdateActiveIndex,
  totalItems,
  isFocused,
  targetX = 0,
  moveVector,
  onUpdateTargetX,
}: FreeLookRigProps) {
  const currentYaw = useRef(0);
  const currentPitch = useRef(0);
  const velRef = useRef({ x: 0, y: 0 });

  useFrame((state, delta) => {
    const safeDelta = Number.isFinite(delta) && delta > 0 ? Math.min(delta, 0.1) : 0.016;

    const rawMoveY =
      moveVector && moveVector.y !== 0
        ? moveVector.y
        : moveDirection !== 0
        ? -moveDirection
        : 0;
    const rawMoveX = moveVector?.x ?? 0;

    // Smooth acceleration & gentle deceleration damping
    const desiredVelY = !isFocused ? rawMoveY * WALKING_SPEED : 0;
    const desiredVelX = !isFocused ? rawMoveX * 4.0 : 0;
    velRef.current.y = THREE.MathUtils.damp(velRef.current.y, desiredVelY, 8.5, safeDelta);
    velRef.current.x = THREE.MathUtils.damp(velRef.current.x, desiredVelX, 8.5, safeDelta);

    if (Math.abs(velRef.current.y) < 0.002 && desiredVelY === 0) velRef.current.y = 0;
    if (Math.abs(velRef.current.x) < 0.002 && desiredVelX === 0) velRef.current.x = 0;

    if (!isFocused && (velRef.current.y !== 0 || velRef.current.x !== 0)) {
      if (velRef.current.y !== 0) {
        const step = -velRef.current.y * safeDelta;
        const safeTargetZ = Number.isFinite(targetZ) ? targetZ : 1.8;
        const nextZ = Math.max(-maxTravelDistance, Math.min(1.8, safeTargetZ + step));
        if (Math.abs(nextZ - targetZ) > 0.0005) onUpdateTargetZ(nextZ);
      }
      if (velRef.current.x !== 0 && onUpdateTargetX) {
        const stepX = velRef.current.x * safeDelta;
        const safeTargetX = Number.isFinite(targetX) ? targetX : 0;
        const nextX = Math.max(-1.25, Math.min(1.25, safeTargetX + stepX));
        if (Math.abs(nextX - targetX) > 0.0005) onUpdateTargetX(nextX);
      }
    }

    const safeTargetZ = Number.isFinite(targetZ) ? targetZ : 1.8;
    const safeTargetX = Number.isFinite(targetX) ? targetX : 0;
    state.camera.position.set(
      THREE.MathUtils.damp(state.camera.position.x, safeTargetX, 7.5, safeDelta),
      1.7,
      THREE.MathUtils.damp(state.camera.position.z, safeTargetZ, 7.5, safeDelta)
    );
    if (!Number.isFinite(state.camera.position.x)) state.camera.position.x = 0;
    if (!Number.isFinite(state.camera.position.z)) state.camera.position.z = 1.8;

    if (!Number.isFinite(currentYaw.current)) currentYaw.current = 0;
    if (!Number.isFinite(currentPitch.current)) currentPitch.current = 0;

    const safeYaw = Number.isFinite(targetYaw) ? targetYaw : 0;
    const safePitch = Number.isFinite(targetPitch)
      ? THREE.MathUtils.clamp(targetPitch, -Math.PI / 4, Math.PI / 4)
      : 0;
    let yawDiff = (safeYaw - currentYaw.current) % (Math.PI * 2);
    if (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    const lookDamping = isFocused ? 7.0 : 9.0;
    currentYaw.current = THREE.MathUtils.damp(
      currentYaw.current,
      currentYaw.current + yawDiff,
      lookDamping,
      safeDelta
    );
    currentPitch.current = THREE.MathUtils.damp(currentPitch.current, safePitch, lookDamping, safeDelta);
    if (!Number.isFinite(currentYaw.current)) currentYaw.current = 0;
    if (!Number.isFinite(currentPitch.current)) currentPitch.current = 0;

    state.camera.rotation.set(currentPitch.current, currentYaw.current, 0, 'YXZ');

    if (!isFocused && totalItems > 0) {
      const progress = Math.max(0, Math.min(1, (1.8 - state.camera.position.z) / maxTravelDistance));
      onUpdateActiveIndex(
        Math.min(totalItems - 1, Math.max(0, Math.round(progress * (totalItems - 1))))
      );
    }
  });
  return null;
}

// --- Lightweight Procedural Terracotta Vessel Placeholder (Streaming / Distant LOD) ---
function CeramicPlaceholderVessel({
  artwork,
  scaleMultiplier = 1.0,
  isDistant = false,
}: {
  artwork: Artwork;
  scaleMultiplier?: number;
  isDistant?: boolean;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const points = useMemo(
    () => [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.14, 0.02),
      new THREE.Vector2(0.24, 0.22),
      new THREE.Vector2(0.22, 0.42),
      new THREE.Vector2(0.11, 0.56),
      new THREE.Vector2(0.15, 0.68),
      new THREE.Vector2(0.12, 0.7),
    ],
    []
  );

  useFrame(({ clock }) => {
    if (ref.current && !isDistant) {
      ref.current.rotation.y = clock.getElapsedTime() * 0.35;
    }
  });

  const variant = (artwork.id ? artwork.id.charCodeAt(0) : 0) % 2;

  return (
    <mesh
      ref={ref}
      scale={[scaleMultiplier, scaleMultiplier, scaleMultiplier]}
      raycast={() => null}
    >
      <latheGeometry args={[points, 20]} />
      <meshStandardMaterial
        color={variant === 0 ? '#b85c3e' : '#c68b59'}
        roughness={isDistant ? 0.45 : 0.22}
        metalness={0.08}
        emissive="#3b1b10"
        emissiveIntensity={isDistant ? 0.05 : 0.14}
      />
    </mesh>
  );
}

// --- 2D Archival Ceramic Display Card on Brushed-Brass & Frosted-Glass Stand ---
function Ceramic2DPedestalDisplay({
  url,
  hovered,
}: {
  url: string;
  hovered: boolean;
}) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [aspectRatio, setAspectRatio] = useState(1.0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const resolvedUrl = toSameOriginMediaUrl(url);
    if (!resolvedUrl) {
      setFailed(true);
      return;
    }
    let alive = true;
    let loadedTex: THREE.Texture | null = null;
    setFailed(false);
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      withCacheBust(resolvedUrl),
      (tex) => {
        if (!alive) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        if (tex.image?.width && tex.image?.height) {
          setAspectRatio(Math.max(0.65, Math.min(1.5, tex.image.width / tex.image.height)));
        }
        loadedTex = tex;
        setTexture(tex);
      },
      undefined,
      () => {
        if (alive) setFailed(true);
      }
    );
    return () => {
      alive = false;
      if (loadedTex) {
        loadedTex.dispose();
      }
    };
  }, [url]);

  const cardH = 0.72;
  const cardW = cardH * aspectRatio;

  return (
    <group position={[0, 0.02, 0]}>
      {/* Brushed brass riser base */}
      <mesh position={[0, 0.02, 0]} raycast={() => null}>
        <boxGeometry args={[cardW * 0.72, 0.04, 0.18]} />
        <meshStandardMaterial color="#c89b54" metalness={0.85} roughness={0.25} />
      </mesh>
      {/* Translucent frosted glass backing plate */}
      <mesh position={[0, cardH / 2 + 0.04, -0.01]} raycast={() => null}>
        <boxGeometry args={[cardW + 0.09, cardH + 0.09, 0.025]} />
        <meshStandardMaterial
          color={hovered ? '#fff7e8' : '#e8ded0'}
          roughness={0.25}
          metalness={0.12}
          transparent
          opacity={0.78}
        />
      </mesh>
      {/* Warm brass edge clips */}
      <mesh position={[0, cardH + 0.095, 0]} raycast={() => null}>
        <boxGeometry args={[cardW + 0.1, 0.02, 0.032]} />
        <meshStandardMaterial color="#c89b54" metalness={0.85} roughness={0.22} />
      </mesh>
      {/* Crisp ceramic photograph */}
      {failed || !texture ? (
        <mesh position={[0, cardH / 2 + 0.04, 0.008]} raycast={() => null}>
          <planeGeometry args={[cardW, cardH]} />
          <meshStandardMaterial color="#9c4d35" roughness={0.6} />
        </mesh>
      ) : (
        <mesh position={[0, cardH / 2 + 0.04, 0.008]} raycast={() => null}>
          <planeGeometry args={[cardW, cardH]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

// --- Stepped Minimalist Travertine & Terracotta Pedestal ---
function CeramicPedestalBase({ hovered }: { hovered: boolean }) {
  return (
    <group>
      {/* Lightweight Floor Contact Shadow beneath pedestal */}
      <PedestalContactShadow position={[0, 0.003, 0]} radius={0.72} opacity={0.68} />

      {/* Warm Terracotta/Bronze Bottom Plinth Ring */}
      <mesh position={[0, 0.04, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.46, 0.5, 0.08, 28]} />
        <meshStandardMaterial color="#9c4d35" roughness={0.42} metalness={0.12} />
      </mesh>

      {/* Stepped Limestone Mid-Collar */}
      <mesh position={[0, 0.12, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.4, 0.44, 0.08, 28]} />
        <meshStandardMaterial color="#dfd2be" roughness={0.35} metalness={0.05} />
      </mesh>

      {/* Tall Organic Cylindrical Travertine Drum */}
      <mesh position={[0, 0.55, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.35, 0.37, 0.78, 28]} />
        <meshStandardMaterial color="#efe6d6" roughness={0.38} metalness={0.04} />
      </mesh>

      {/* Recessed Satin Brass Accent Collar */}
      <mesh position={[0, 0.955, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.41, 0.39, 0.03, 28]} />
        <meshStandardMaterial
          color={hovered ? '#e6bc6a' : '#c89b54'}
          roughness={0.22}
          metalness={0.86}
        />
      </mesh>

      {/* Stepped Circular Top Dish / Platform */}
      <mesh position={[0, 0.995, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.44, 0.43, 0.05, 28]} />
        <meshStandardMaterial color="#f6efe3" roughness={0.24} metalness={0.06} />
      </mesh>

      {/* Lightweight Contact Shadow atop the pedestal dish directly under the ceramic piece */}
      <PedestalContactShadow position={[0, PEDESTAL_TOP_Y + 0.003, 0]} radius={0.38} opacity={0.55} />
    </group>
  );
}

// --- Recessed Curved Terracotta & Limestone Wall Alcove per Bay ---
function CeramicWallAlcove({
  isLeft,
  zPosition,
}: {
  isLeft: boolean;
  zPosition: number;
}) {
  const wallX = isLeft ? -(CORRIDOR_WIDTH / 2 - 0.08) : CORRIDOR_WIDTH / 2 - 0.08;
  const rotY = isLeft ? Math.PI / 2 : -Math.PI / 2;

  return (
    <group position={[wallX, 0, zPosition]} rotation={[0, rotY, 0]}>
      {/* Warm Terracotta Recessed Niche Backing */}
      <mesh position={[0, 1.85, 0.01]} raycast={() => null}>
        <planeGeometry args={[2.1, 3.3]} />
        <meshStandardMaterial color="#b35c40" roughness={0.82} />
      </mesh>

      {/* Semicircular Arched Crown */}
      <mesh position={[0, 2.7, 0.06]} raycast={() => null}>
        <torusGeometry args={[1.05, 0.1, 10, 24, Math.PI]} />
        <meshStandardMaterial color="#e5d7c1" roughness={0.48} metalness={0.05} />
      </mesh>

      {/* Left & Right Limestone Pilasters */}
      {[-1.08, 1.08].map((px) => (
        <mesh key={px} position={[px, 1.45, 0.07]} raycast={() => null}>
          <boxGeometry args={[0.18, 2.7, 0.14]} />
          <meshStandardMaterial color="#e5d7c1" roughness={0.45} metalness={0.05} />
        </mesh>
      ))}

      {/* Subtle Warm Brass Alcove Keystone */}
      <mesh position={[0, 3.74, 0.1]} raycast={() => null}>
        <boxGeometry args={[0.24, 0.14, 0.12]} />
        <meshStandardMaterial color="#c89b54" metalness={0.82} roughness={0.28} />
      </mesh>
    </group>
  );
}

// --- Individual Ceramic Pedestal Display (Per-Item Suspense + Staggered Proximity) ---
function CeramicPedestalBay({
  artwork,
  index,
  isFocused,
  locale,
  onFocus,
  onOpenModal,
}: {
  artwork: Artwork;
  index: number;
  isFocused: boolean;
  locale: 'ckb' | 'ar' | 'en';
  onFocus: (artwork: Artwork, index: number) => void;
  onOpenModal: (artwork: Artwork) => void;
}) {
  const isLeft = index % 2 === 0;
  const zPosition = -(ENTRY_BUFFER + index * SPACING_INTERVAL);
  const xPosition = isLeft ? -PEDESTAL_X_OFFSET : PEDESTAL_X_OFFSET;
  const rotationY = isLeft ? Math.PI / 2 : -Math.PI / 2;

  const [hovered, setHovered] = useState(false);
  const [isClose, setIsClose] = useState(() => index < 4 || isFocused);
  const frameCounter = useRef(index % 10);
  const spotlightRef = useRef<THREE.PointLight>(null);

  const modelScale =
    typeof artwork.modelScale === 'number' && artwork.modelScale > 0 ? artwork.modelScale : 1.0;
  const has3DFile = Boolean(artwork.modelUrl && !artwork.modelUrl.startsWith('idb://'));

  useFrame(({ camera }, delta) => {
    frameCounter.current++;
    if (frameCounter.current % 10 === 0 || isFocused) {
      const dx = camera.position.x - xPosition;
      const dz = camera.position.z - zPosition;
      const distSq = dx * dx + dz * dz;

      const LOAD_DIST_SQ = 18 * 18;
      const UNLOAD_DIST_SQ = 26 * 26;

      if (!isClose && (distSq < LOAD_DIST_SQ || isFocused)) {
        setIsClose(true);
      } else if (isClose && distSq > UNLOAD_DIST_SQ && !isFocused) {
        setIsClose(false);
      }
    }

    if (spotlightRef.current) {
      const targetIntensity = hovered || isFocused ? 24 : 15;
      spotlightRef.current.intensity = THREE.MathUtils.lerp(
        spotlightRef.current.intensity,
        targetIntensity,
        Math.min(delta, 0.1) * 6
      );
    }
  });

  // Prioritize closest 4 items near entrance immediately; stagger further items smoothly
  const isModelActive = useStaggeredProximityLoad({
    isClose,
    isFocused,
    priorityRank: index,
    immediateCount: 4,
  });

  const plaqueText = useMemo(() => {
    const title = artwork?.title?.[locale] || artwork?.title?.ckb || artwork?.title?.en || '';
    const artist = artwork?.artist?.[locale] || artwork?.artist?.ckb || artwork?.artist?.en || '';
    return `${title} • ${artist} • ${artwork.year}`;
  }, [artwork, locale]);

  return (
    <>
      {/* Curved Alcove Niche Behind Each Bay */}
      <CeramicWallAlcove isLeft={isLeft} zPosition={zPosition} />

      {/* Minimalist Stepped Ceramic Pedestal & Display */}
      <group position={[xPosition, 0, zPosition]} rotation={[0, rotationY, 0]}>
        {/* Recessed Warm Gallery Down-Spotlight (Desktop proximity only to reduce mobile GPU light load) */}
        {(isModelActive || hovered) &&
          !(
            typeof window !== 'undefined' &&
            (window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches)
          ) && (
          <pointLight
            ref={spotlightRef}
            position={[0, 3.05, 0.25]}
            intensity={hovered || isFocused ? 24 : 15}
            distance={5.5}
            decay={2}
            color="#fff0d4"
          />
        )}

        {/* Warm Recessed Spotlight Fixture Halo */}
        <mesh position={[0, 3.45, 0.2]} raycast={() => null}>
          <cylinderGeometry args={[0.09, 0.12, 0.06, 16]} />
          <meshStandardMaterial
            color="#3d2b22"
            emissive="#ffdfaa"
            emissiveIntensity={hovered || isFocused ? 0.9 : 0.45}
            metalness={0.6}
            roughness={0.3}
          />
        </mesh>

        {/* Generous Invisible Hit Target for Frictionless Mobile Tap & Focus */}
        <mesh
          position={[0, 1.15, 0]}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHovered(false);
            document.body.style.cursor = 'auto';
          }}
          onClick={(e) => {
            e.stopPropagation();
            onFocus(artwork, index);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onOpenModal(artwork);
          }}
        >
          <cylinderGeometry args={[0.68, 0.68, 2.2, 14]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* Pedestal Architecture */}
        <CeramicPedestalBase hovered={hovered || isFocused} />

        {/* Ceramic Artwork Display (3D .glb with Per-Item Suspense, OR 2D Framed Glass Stand) */}
        <group position={[0, PEDESTAL_TOP_Y, 0]}>
          {has3DFile && artwork.modelUrl ? (
            <SmartGLBModel
              url={artwork.modelUrl}
              scaleMultiplier={modelScale}
              targetBoxSize={0.78}
              fallback={
                <CeramicPlaceholderVessel
                  artwork={artwork}
                  scaleMultiplier={modelScale}
                  isDistant={!isModelActive}
                />
              }
            />
          ) : (
            <Suspense
              fallback={
                <CeramicPlaceholderVessel artwork={artwork} scaleMultiplier={modelScale} />
              }
            >
              <Ceramic2DPedestalDisplay url={artwork.imageUrl} hovered={hovered || isFocused} />
            </Suspense>
          )}
        </group>

        {/* Glass & Brushed Brass Museum Plaque on Angled Front Rim */}
        <group position={[0, 0.62, 0.39]} rotation={[-Math.PI / 8, 0, 0]}>
          {/* Brushed Brass Frame */}
          <mesh position={[0, 0, 0]} raycast={() => null}>
            <boxGeometry args={[0.76, 0.22, 0.015]} />
            <meshStandardMaterial color="#b48a46" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Frosted Cream-Glass Plate */}
          <mesh position={[0, 0, 0.01]} raycast={() => null}>
            <boxGeometry args={[0.72, 0.18, 0.01]} />
            <meshStandardMaterial
              color={hovered || isFocused ? '#fff5df' : '#f4ebd9'}
              emissive={hovered || isFocused ? '#e3b868' : '#734832'}
              emissiveIntensity={hovered || isFocused ? 0.22 : 0.08}
              roughness={0.22}
              metalness={0.18}
            />
          </mesh>
          <Text
            position={[0, 0, 0.018]}
            fontSize={0.048}
            font={locale === 'en' ? undefined : withCacheBust('/fonts/NotoSansArabic-Bold.ttf')}
            direction={locale === 'en' ? 'ltr' : 'rtl'}
            color="#1f1612"
            anchorX="center"
            anchorY="middle"
            maxWidth={0.68}
            textAlign="center"
            raycast={() => null}
          >
            {plaqueText}
          </Text>
        </group>
      </group>
    </>
  );
}

// --- Signature Warm Travertine & Terracotta Pavilion Architecture (Auto-Expands) ---
function CeramicsPavilionArchitecture({ corridorLength }: { corridorLength: number }) {
  const centerZ = -corridorLength / 2 + 2;
  const archCount = Math.max(4, Math.floor(corridorLength / 5.5));
  const archPositions = useMemo(() => {
    const list: number[] = [];
    for (let i = 0; i < archCount; i++) list.push(1.5 - i * 5.5);
    return list;
  }, [archCount]);

  return (
    <group>
      {/* 1. Warm Honey Travertine Floor */}
      <mesh position={[0, 0, centerZ]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <planeGeometry args={[CORRIDOR_WIDTH, corridorLength]} />
        <meshStandardMaterial color="#dfd3c1" roughness={0.32} metalness={0.05} />
      </mesh>

      {/* Central Clay/Terracotta Museum Runner Carpet */}
      <mesh position={[0, 0.005, centerZ]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <planeGeometry args={[2.0, corridorLength]} />
        <meshStandardMaterial color="#a65239" roughness={0.78} />
      </mesh>

      {/* Satin Brass Runner Inlay Borders */}
      {[-1.03, 1.03].map((x) => (
        <mesh
          key={x}
          position={[x, 0.007, centerZ]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        >
          <planeGeometry args={[0.04, corridorLength]} />
          <meshStandardMaterial color="#c89b54" roughness={0.25} metalness={0.82} />
        </mesh>
      ))}

      {/* 2. Warm Cream Limestone Ceiling */}
      <mesh
        position={[0, CORRIDOR_HEIGHT, centerZ]}
        rotation={[Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[CORRIDOR_WIDTH, corridorLength]} />
        <meshStandardMaterial color="#f4ede1" roughness={0.85} />
      </mesh>

      {/* 3. Side Limestone Plaster Walls */}
      <mesh
        position={[-CORRIDOR_WIDTH / 2, CORRIDOR_HEIGHT / 2, centerZ]}
        rotation={[0, Math.PI / 2, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[corridorLength, CORRIDOR_HEIGHT]} />
        <meshStandardMaterial color="#ece3d3" roughness={0.82} />
      </mesh>
      <mesh
        position={[CORRIDOR_WIDTH / 2, CORRIDOR_HEIGHT / 2, centerZ]}
        rotation={[0, -Math.PI / 2, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[corridorLength, CORRIDOR_HEIGHT]} />
        <meshStandardMaterial color="#ece3d3" roughness={0.82} />
      </mesh>

      {/* 4. Continuous Terracotta Plinths & Upper Cove Cornices */}
      {[-CORRIDOR_WIDTH / 2 + 0.05, CORRIDOR_WIDTH / 2 - 0.05].map((x) => (
        <React.Fragment key={x}>
          <mesh position={[x, 0.14, centerZ]} raycast={() => null}>
            <boxGeometry args={[0.1, 0.28, corridorLength]} />
            <meshStandardMaterial color="#9c4d35" roughness={0.5} metalness={0.08} />
          </mesh>
          <mesh position={[x, CORRIDOR_HEIGHT - 0.1, centerZ]} raycast={() => null}>
            <boxGeometry args={[0.1, 0.2, corridorLength]} />
            <meshStandardMaterial color="#d9c9b2" roughness={0.45} metalness={0.08} />
          </mesh>
        </React.Fragment>
      ))}

      {/* 5. Rhythmic Curved Overhead Vaulted Limestone Arches */}
      {archPositions.map((z, idx) => (
        <group key={idx} position={[0, CORRIDOR_HEIGHT - 1.25, z]}>
          <mesh position={[0, 0, 0]} raycast={() => null}>
            <torusGeometry args={[CORRIDOR_WIDTH / 2 - 0.12, 0.13, 10, 28, Math.PI]} />
            <meshStandardMaterial color="#e4d6c0" roughness={0.48} metalness={0.05} />
          </mesh>
          {/* Warm overhead ambient fixture per arch */}
          {idx % 2 === 0 && (
            <pointLight
              position={[0, 1.0, 0]}
              intensity={6}
              distance={8.5}
              decay={2}
              color="#fff1d8"
            />
          )}
        </group>
      ))}

      {/* 6. Overhead Entrance Archway */}
      <GalleryWelcomeOverheadArch />

      {/* 7. Entrance Wall with Kurdish Welcome Plaque */}
      <group position={[0, CORRIDOR_HEIGHT / 2, 2.5]} rotation={[0, Math.PI, 0]}>
        <mesh raycast={() => null}>
          <planeGeometry args={[CORRIDOR_WIDTH, CORRIDOR_HEIGHT]} />
          <meshStandardMaterial color="#ebe2d2" roughness={0.78} />
        </mesh>
        <GalleryWelcomeSign />
      </group>

      {/* 8. Back End Wall (Official Institute Emblem) */}
      <group position={[0, CORRIDOR_HEIGHT / 2, -corridorLength + 2]}>
        <mesh raycast={() => null}>
          <planeGeometry args={[CORRIDOR_WIDTH, CORRIDOR_HEIGHT]} />
          <meshStandardMaterial color="#ebe2d2" roughness={0.78} />
        </mesh>
        <InstituteEndWallLogo />
      </group>
    </group>
  );
}

// --- MixedScene (Ceramics Hall) Props ---
export interface MixedSceneProps {
  artworks: Artwork[];
  locale: 'ckb' | 'ar' | 'en';
  targetZ: number;
  moveDirection: number;
  targetYaw: number;
  targetPitch: number;
  focusedArtworkIndex?: number | null;
  onUpdateTargetZ: (z: number) => void;
  onUpdateActiveIndex: (index: number) => void;
  onFocusArtwork?: (artwork: Artwork, index: number) => void;
  onOpenModal?: (artwork: Artwork) => void;
  targetX?: number;
  moveVector?: { x: number; y: number };
  onUpdateTargetX?: (x: number) => void;
}

export function MixedScene({
  artworks,
  locale,
  targetZ,
  moveDirection,
  targetYaw,
  targetPitch,
  focusedArtworkIndex = null,
  onUpdateTargetZ,
  onUpdateActiveIndex,
  onFocusArtwork,
  onOpenModal,
  targetX = 0,
  moveVector,
  onUpdateTargetX,
}: MixedSceneProps) {
  // Strictly ensure Ceramics artworks (supporting dynamic DB additions)
  const ceramicArtworks = useMemo(() => {
    const filtered = artworks.filter(
      (a) =>
        a.department === 'ceramics' ||
        a.category === 'ceramics' ||
        getArtworkDepartment(a) === 'ceramics'
    );
    return filtered.length > 0 ? filtered : artworks;
  }, [artworks]);

  // Dynamic Auto-Expansion: length & bay count grow seamlessly as Supabase adds ceramics
  const corridorLength = useMemo(
    () => Math.max(26, ceramicArtworks.length * SPACING_INTERVAL + ENTRY_BUFFER + EXIT_BUFFER),
    [ceramicArtworks.length]
  );
  const maxTravelDistance = useMemo(() => corridorLength - 7, [corridorLength]);

  // Release GLB caches & GPU memory when switching out of the Ceramics Hall
  useEffect(() => {
    const urls = ceramicArtworks.map((a) => a.modelUrl);
    return () => {
      clearHallGLBCache(urls);
    };
  }, [ceramicArtworks]);

  const handleFocus = useCallback(
    (artwork: Artwork, index: number) => {
      if (onFocusArtwork) {
        onFocusArtwork(artwork, index);
      }
    },
    [onFocusArtwork]
  );

  const handleModal = useCallback(
    (artwork: Artwork) => {
      if (onOpenModal) {
        onOpenModal(artwork);
      }
    },
    [onOpenModal]
  );

  return (
    <>
      <color attach="background" args={['#efe7da']} />
      <fog attach="fog" args={['#efe7da', 10, Math.max(40, corridorLength * 0.8)]} />

      {/* Warm Inviting Museum Studio Lighting (Glaze & Earth Highlights, Zero Expensive Real-Time Shadow Passes) */}
      <ambientLight intensity={1.45} color="#fffaf0" />
      <directionalLight position={[4, 8, 4]} intensity={1.9} color="#fff5e4" />
      <directionalLight position={[-4, 6, -12]} intensity={1.25} color="#fdf7ee" />
      <hemisphereLight args={['#fffaf2', '#d7c3aa', 1.25]} />

      <FreeLookCameraRig
        targetZ={targetZ}
        moveDirection={moveDirection}
        targetYaw={targetYaw}
        targetPitch={targetPitch}
        maxTravelDistance={maxTravelDistance}
        onUpdateTargetZ={onUpdateTargetZ}
        onUpdateActiveIndex={onUpdateActiveIndex}
        totalItems={ceramicArtworks.length}
        isFocused={focusedArtworkIndex !== null}
        targetX={targetX}
        moveVector={moveVector}
        onUpdateTargetX={onUpdateTargetX}
      />

      {/* Architectural Shell expands dynamically with item count */}
      <CeramicsPavilionArchitecture corridorLength={corridorLength} />

      {/* Pedestals & Alcoves rendered immediately; each 3D/2D asset loads asynchronously */}
      {ceramicArtworks.map((art, idx) => (
        <CeramicPedestalBay
          key={art.id}
          artwork={art}
          index={idx}
          isFocused={focusedArtworkIndex === idx}
          locale={locale}
          onFocus={handleFocus}
          onOpenModal={handleModal}
        />
      ))}
    </>
  );
}
