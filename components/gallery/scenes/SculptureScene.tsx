'use client';

import React, { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { Artwork, getArtworkDepartment } from '@/data/artworks';
import { withCacheBust } from '@/lib/cacheBust';
import {
  SmartGLBModel,
  PedestalContactShadow,
  useStaggeredProximityLoad,
  clearHallGLBCache,
} from './SmartGLBModel';

// --- Wireframe Fallback Box ---
function FallbackBox({ position }: { position?: [number, number, number] }) {
  return (
    <mesh position={position ?? [0, 0.45, 0]}>
      <boxGeometry args={[0.55, 0.55, 0.55]} />
      <meshStandardMaterial color="#4a3e2a" roughness={0.6} metalness={0.4} wireframe />
    </mesh>
  );
}

// --- High-Resolution Procedural Kurdistan Flag & Woven Satin Micro-Bump Textures ---
function createKurdistanFlagTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  // Sharp 2048x1360 texture (3:2 ratio) balancing museum crispness and fast mobile GPU upload
  canvas.width = 2048;
  canvas.height = 1360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const h = canvas.height;
  const w = canvas.width;
  const stripeH = h / 3;

  // 1. Deep Crimson Red (#C8102E)
  ctx.fillStyle = '#C8102E';
  ctx.fillRect(0, 0, w, stripeH);

  // 2. Warm Satin White (#F8F7F4)
  ctx.fillStyle = '#F8F7F4';
  ctx.fillRect(0, stripeH, w, stripeH);

  // 3. Deep Emerald Green (#1C7C3B)
  ctx.fillStyle = '#1C7C3B';
  ctx.fillRect(0, stripeH * 2, w, h - stripeH * 2);

  // Subtle woven silk vertical gradient across the fabric + stitched hoist sleeve seam
  const sheenGrad = ctx.createLinearGradient(0, 0, w, h);
  sheenGrad.addColorStop(0, 'rgba(0, 0, 0, 0.08)');
  sheenGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.04)');
  sheenGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.02)');
  sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(0, 0, w, h);

  // Stitched hoist reinforcement band along left pole edge
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.fillRect(0, 0, 14, h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(18, h);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4. Center Radiant 21-Ray Golden Sun (#F5C400 - Rojî Kurdistanê) with subtle warm inner glow
  const cx = w / 2;
  const cy = h / 2;
  const sunRadius = h * 0.148;
  const rayOuter = h * 0.312;
  const rayInner = sunRadius * 0.96;
  const totalRays = 21;

  // Soft warm golden glow behind sun emblem
  const glowGrad = ctx.createRadialGradient(cx, cy, sunRadius * 0.35, cx, cy, rayOuter * 1.08);
  glowGrad.addColorStop(0, 'rgba(255, 232, 110, 0.38)');
  glowGrad.addColorStop(0.6, 'rgba(245, 196, 0, 0.14)');
  glowGrad.addColorStop(1, 'rgba(245, 196, 0, 0)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, rayOuter * 1.08, 0, Math.PI * 2);
  ctx.fill();

  // Sharp, mathematically centered 21 sun rays
  ctx.fillStyle = '#F5C400';
  for (let i = 0; i < totalRays; i++) {
    const angle = (i * 2 * Math.PI) / totalRays - Math.PI / 2;
    const angleLeft = angle - (Math.PI / totalRays) * 0.94;
    const angleRight = angle + (Math.PI / totalRays) * 0.94;

    const tipX = cx + Math.cos(angle) * rayOuter;
    const tipY = cy + Math.sin(angle) * rayOuter;
    const baseLX = cx + Math.cos(angleLeft) * rayInner;
    const baseLY = cy + Math.sin(angleLeft) * rayInner;
    const baseRX = cx + Math.cos(angleRight) * rayInner;
    const baseRY = cy + Math.sin(angleRight) * rayInner;

    ctx.beginPath();
    ctx.moveTo(baseLX, baseLY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(baseRX, baseRY);
    ctx.closePath();
    ctx.fill();
  }

  // Central sun disc with subtle warm inner core gradient
  const sunGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, sunRadius);
  sunGrad.addColorStop(0, '#FFE047');
  sunGrad.addColorStop(0.65, '#F5C400');
  sunGrad.addColorStop(1, '#E5B200');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, sunRadius, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function createSatinWeaveBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Fine diagonal twill/satin thread pattern
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const twill = ((x + y) % 8 === 0) ? 168 : ((x - y + size) % 8 === 0 ? 142 : 108);
      ctx.fillStyle = `rgb(${twill},${twill},${twill})`;
      ctx.fillRect(x, y, 3, 3);
    }
  }

  const bump = new THREE.CanvasTexture(canvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(32, 22);
  bump.needsUpdate = true;
  return bump;
}

// --- VIP Centerpiece: Photorealistic Satin Kurdistan Flag + Polished Brass Pole & Base ---
function VIPFlagCenterpiece() {
  const [textures, setTextures] = useState<{
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
  } | null>(null);

  useEffect(() => {
    const map = createKurdistanFlagTexture();
    const bumpMap = createSatinWeaveBumpTexture();
    setTextures({ map, bumpMap });
    return () => {
      map.dispose();
      bumpMap.dispose();
    };
  }, []);

  // Shared custom uniform object for GPU cloth wave animation
  const customUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  // PBR MeshPhysicalMaterial with satin sheen, woven bump map, and layered wind shader
  const clothMaterial = useMemo(() => {
    if (!textures) return null;

    const mat = new THREE.MeshPhysicalMaterial({
      map: textures.map,
      bumpMap: textures.bumpMap,
      bumpScale: 0.014,
      side: THREE.DoubleSide,
      roughness: 0.48,
      metalness: 0.05,
      sheen: 0.6,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color('#fff5dc'),
    });

    mat.customProgramCacheKey = () => 'kurdistan_flag_satin_cloth_v3';

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = customUniforms.uTime;
      shader.vertexShader = `uniform float uTime;\n` + shader.vertexShader;

      // 1. Layered sinusoidal wind waves: pinned rigidly at uv.x = 0, expanding toward fly edge
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>

        float pinWeight = smoothstep(0.0, 0.96, uv.x);

        // Primary gentle museum air-current swell
        float wave1 = sin(uv.x * 4.4 - uTime * 2.1 + uv.y * 1.45) * 0.15;

        // Secondary diagonal cloth ripple
        float wave2 = cos(uv.x * 8.2 - uTime * 3.3 + uv.y * 3.1) * 0.048;

        // Delicate high-frequency trailing tip flutter
        float wave3 = sin(uv.x * 13.0 - uTime * 4.8 + uv.y * 4.2) * 0.02 * pow(uv.x, 1.8);

        // Gentle vertical cloth drape sag proportional to distance from mast
        float drapeY = (sin(uv.x * 2.8 - uTime * 1.4) * 0.028 - 0.035) * pinWeight;

        transformed.z += (wave1 + wave2 + wave3) * pinWeight;
        transformed.y += drapeY * (1.0 - uv.y * 0.35);
        `
      );

      // 2. Analytic partial derivatives (dW/du, dW/dv) for crisp fold shadows & satin sheen highlights
      shader.vertexShader = shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `
        #include <beginnormal_vertex>

        float pNorm = smoothstep(0.0, 0.96, uv.x);
        float dWz_dx = (
          cos(uv.x * 4.4 - uTime * 2.1 + uv.y * 1.45) * 4.4 * 0.15
          - sin(uv.x * 8.2 - uTime * 3.3 + uv.y * 3.1) * 8.2 * 0.048
          + cos(uv.x * 13.0 - uTime * 4.8 + uv.y * 4.2) * 13.0 * 0.02 * pow(uv.x, 1.8)
        ) * pNorm * 0.48;

        float dWz_dy = (
          cos(uv.x * 4.4 - uTime * 2.1 + uv.y * 1.45) * 1.45 * 0.15
          - sin(uv.x * 8.2 - uTime * 3.3 + uv.y * 3.1) * 3.1 * 0.048
        ) * pNorm * 0.45;

        objectNormal = normalize(vec3(-dWz_dx, -dWz_dy, 1.0));
        `
      );
    };

    return mat;
  }, [textures, customUniforms]);

  // Clean up material on unmount
  useEffect(() => {
    return () => {
      clothMaterial?.dispose();
    };
  }, [clothMaterial]);

  // Update wind simulation time on each animation frame
  useFrame(({ clock }) => {
    if (customUniforms) {
      customUniforms.uTime.value = clock.getElapsedTime();
    }
  });

  // Spatial alignment: mast & ornate base placed cleanly at POLE_X so hoisted flag frames the center
  const POLE_X = -1.15;
  const FLAG_WIDTH = 3.0;
  const FLAG_HEIGHT = 2.0;
  const FLAG_CENTER_X = POLE_X + FLAG_WIDTH / 2; // +0.35 -> hoist edge aligns cleanly at POLE_X (-1.15)
  const FLAG_CENTER_Y = 3.25; // Top = 4.25, Bottom = 2.25

  // VIP Barrier Geometry Constants
  const BARRIER_RADIUS = 2.5;
  const STANCHION_COUNT = 10;
  const STANCHION_HEIGHT = 0.96;
  const ROPE_COLLAR_Y = 0.88;

  // Stanchion Positions
  const stanchionPositions = useMemo(() => {
    const list: THREE.Vector3[] = [];
    for (let i = 0; i < STANCHION_COUNT; i++) {
      const angle = (i / STANCHION_COUNT) * Math.PI * 2;
      list.push(
        new THREE.Vector3(
          Math.sin(angle) * BARRIER_RADIUS,
          ROPE_COLLAR_Y,
          Math.cos(angle) * BARRIER_RADIUS
        )
      );
    }
    return list;
  }, [BARRIER_RADIUS, STANCHION_COUNT, ROPE_COLLAR_Y]);

  // Drooping Red Velvet Rope Tube Geometries between consecutive stanchions
  const ropeCurves = useMemo(() => {
    const curves: THREE.CatmullRomCurve3[] = [];
    for (let i = 0; i < STANCHION_COUNT; i++) {
      const p1 = stanchionPositions[i];
      const p2 = stanchionPositions[(i + 1) % STANCHION_COUNT];

      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      mid.y -= 0.19; // Natural gravitational droop

      curves.push(new THREE.CatmullRomCurve3([p1, mid, p2]));
    }
    return curves;
  }, [stanchionPositions, STANCHION_COUNT]);

  return (
    <group position={[0, 0, 0]}>
      {/* ── 1. Museum-Grade Polished Brass Flagpole, Ornate Base & Satin Kurdistan Flag ── */}
      <group position={[0, 0, 0]}>
        {/* Anchored Ornate Stepped Brass & Marble Base directly under Mast at POLE_X */}
        <group position={[POLE_X, 0, 0]}>
          <PedestalContactShadow position={[0, 0.004, 0]} radius={0.62} opacity={0.65} />

          {/* Lower Travertine Marble Plinth Foot */}
          <mesh position={[0, 0.055, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.36, 0.42, 0.11, 28]} />
            <meshStandardMaterial color="#f2ece0" roughness={0.28} metalness={0.08} />
          </mesh>

          {/* Stepped Brushed Brass Tier 1 */}
          <mesh position={[0, 0.145, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.25, 0.31, 0.07, 28]} />
            <meshStandardMaterial color="#C9A24B" roughness={0.22} metalness={0.9} />
          </mesh>

          {/* Stepped Brushed Brass Tier 2 + Decorative Trim Ring */}
          <mesh position={[0, 0.215, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.14, 0.21, 0.07, 28]} />
            <meshStandardMaterial color="#b38c38" roughness={0.24} metalness={0.9} />
          </mesh>
          <mesh position={[0, 0.27, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.08, 0.02, 12, 24]} />
            <meshStandardMaterial color="#e0be6e" roughness={0.18} metalness={0.92} />
          </mesh>

          {/* Tapered Polished Brass Flagpole Mast */}
          <mesh position={[0, 2.38, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.032, 0.042, 4.5, 20]} />
            <meshStandardMaterial color="#C9A24B" roughness={0.22} metalness={0.9} />
          </mesh>

          {/* Decorative Top Collar & Golden Finial Sphere Crown */}
          <mesh position={[0, 4.61, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.055, 0.04, 0.06, 20]} />
            <meshStandardMaterial color="#d8b55d" roughness={0.2} metalness={0.92} />
          </mesh>
          <mesh position={[0, 4.71, 0]} raycast={() => null}>
            <sphereGeometry args={[0.085, 20, 20]} />
            <meshStandardMaterial color="#e0be6e" roughness={0.16} metalness={0.95} />
          </mesh>

          {/* Small Brass Hoist Mounting Rings attaching the left edge of the flag cleanly */}
          {[4.2, 3.25, 2.3].map((ringY) => (
            <group key={ringY} position={[0, ringY, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <torusGeometry args={[0.046, 0.008, 8, 20]} />
                <meshStandardMaterial color="#e0be6e" roughness={0.2} metalness={0.92} />
              </mesh>
              <mesh position={[0.042, 0, 0]} raycast={() => null}>
                <boxGeometry args={[0.035, 0.018, 0.014]} />
                <meshStandardMaterial color="#C9A24B" roughness={0.24} metalness={0.9} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Waving Satin Kurdistan Flag: 48x32 High-Subdivision Geometry at 60fps mobile perf */}
        <mesh position={[FLAG_CENTER_X, FLAG_CENTER_Y, 0]} raycast={() => null}>
          <planeGeometry args={[FLAG_WIDTH, FLAG_HEIGHT, 48, 32]} />
          {clothMaterial ? (
            <primitive object={clothMaterial} attach="material" />
          ) : (
            <meshPhysicalMaterial
              color="#C8102E"
              roughness={0.48}
              metalness={0.05}
              sheen={0.6}
              sheenRoughness={0.5}
              side={THREE.DoubleSide}
            />
          )}
        </mesh>

        {/* Dedicated Warm Key & Rim Spotlights showcasing Flag folds & satin weave */}
        <pointLight
          position={[FLAG_CENTER_X, 4.6, 1.8]}
          intensity={26}
          distance={7.5}
          decay={2}
          color="#fff5df"
        />
        <pointLight
          position={[FLAG_CENTER_X, 3.9, -1.6]}
          intensity={14}
          distance={6.5}
          decay={2}
          color="#ffeac7"
        />
      </group>

      {/* ── 2. VIP Barrier: Golden Stanchions ── */}
      {stanchionPositions.map((pos, idx) => (
        <group key={`stanchion-${idx}`} position={[pos.x, 0, pos.z]}>
          {/* Heavy Brass Base Plinth */}
          <mesh position={[0, 0.02, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.16, 0.19, 0.04, 20]} />
            <meshStandardMaterial color="#C9A24B" roughness={0.22} metalness={0.9} />
          </mesh>
          <mesh position={[0, 0.05, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.11, 0.15, 0.03, 20]} />
            <meshStandardMaterial color="#9c7b32" roughness={0.25} metalness={0.85} />
          </mesh>

          {/* Slender Golden Post */}
          <mesh position={[0, STANCHION_HEIGHT / 2, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.018, 0.02, STANCHION_HEIGHT, 16]} />
            <meshStandardMaterial color="#C9A24B" roughness={0.22} metalness={0.92} />
          </mesh>

          {/* Rope Attachment Collar */}
          <mesh position={[0, ROPE_COLLAR_Y, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.032, 0.032, 0.04, 16]} />
            <meshStandardMaterial color="#9c7b32" roughness={0.2} metalness={0.9} />
          </mesh>

          {/* Spherical Crown Finial */}
          <mesh position={[0, STANCHION_HEIGHT + 0.045, 0]} raycast={() => null}>
            <sphereGeometry args={[0.045, 16, 16]} />
            <meshStandardMaterial color="#e0be6e" roughness={0.18} metalness={0.95} />
          </mesh>
        </group>
      ))}

      {/* ── 3. Drooping Red Velvet Ropes ── */}
      {ropeCurves.map((curve, idx) => (
        <mesh key={`rope-${idx}`} raycast={() => null}>
          <tubeGeometry args={[curve, 20, 0.022, 8, false]} />
          <meshStandardMaterial
            color="#8A0303"
            roughness={0.88}
            metalness={0.06}
          />
        </mesh>
      ))}

      {/* Velvet Rope Gold Hook Clasps at ends */}
      {stanchionPositions.map((pos, idx) => (
        <group key={`clasp-${idx}`} position={[pos.x, pos.y, pos.z]}>
          <mesh raycast={() => null}>
            <torusGeometry args={[0.028, 0.007, 8, 16]} />
            <meshStandardMaterial color="#C9A24B" roughness={0.22} metalness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// --- Classical White Marble Pedestal (for hasPedestal === true) ---
function WhiteMarblePedestal({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Top Carrara Marble Slab */}
      <mesh position={[0, 0.48, 0]}>
        <boxGeometry args={[0.96, 0.07, 0.96]} />
        <meshStandardMaterial color="#faf7f0" roughness={0.22} metalness={0.08} />
      </mesh>
      {/* Golden Fillet Trim under Top Slab */}
      <mesh position={[0, 0.435, 0]}>
        <boxGeometry args={[0.92, 0.02, 0.92]} />
        <meshStandardMaterial color="#D4AF37" roughness={0.2} metalness={0.85} />
      </mesh>
      {/* Main Fluted Shaft */}
      <mesh position={[0, 0.0, 0]}>
        <cylinderGeometry args={[0.34, 0.38, 0.84, 20]} />
        <meshStandardMaterial color="#f5f0e6" roughness={0.3} metalness={0.06} />
      </mesh>
      {/* Golden Astragal Ring */}
      <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.365, 0.016, 8, 24]} />
        <meshBasicMaterial color="#D4AF37" />
      </mesh>
      {/* Base Plinth */}
      <mesh position={[0, -0.46, 0]}>
        <boxGeometry args={[0.92, 0.08, 0.92]} />
        <meshStandardMaterial color="#faf7f0" roughness={0.25} metalness={0.08} />
      </mesh>
    </group>
  );
}

// --- Classical Bronze Fallback Geometry (Used for distant LOD & loading states) ---
function SculpturePlaceholderShape({
  artwork,
  scaleMultiplier = 1.0,
  isDistant = false,
}: {
  artwork: Artwork;
  scaleMultiplier?: number;
  isDistant?: boolean;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const shapeIndex = (artwork.id ? artwork.id.charCodeAt(0) : 0) % 4;

  useFrame(({ clock }) => {
    // Only animate rotation if close; distant placeholders stay static to save CPU
    if (ref.current && !isDistant) {
      ref.current.rotation.y = clock.getElapsedTime() * 0.4;
      ref.current.position.y = 0.45 * scaleMultiplier + Math.sin(clock.getElapsedTime() * 1.1) * 0.02;
    }
  });

  return (
    <mesh
      ref={ref}
      position={[0, 0.45 * scaleMultiplier, 0]}
      scale={[scaleMultiplier, scaleMultiplier, scaleMultiplier]}
      raycast={() => null}
    >
      {shapeIndex === 0 && <octahedronGeometry args={[0.42, 0]} />}
      {shapeIndex === 1 && <dodecahedronGeometry args={[0.36, 0]} />}
      {shapeIndex === 2 && <icosahedronGeometry args={[0.38, 0]} />}
      {shapeIndex === 3 && <torusKnotGeometry args={[0.26, 0.09, 32, 10]} />}
      <meshStandardMaterial
        color="#B87333"
        roughness={0.3}
        metalness={0.82}
        emissive="#3d2000"
        emissiveIntensity={isDistant ? 0.08 : 0.2}
      />
    </mesh>
  );
}

// --- Single Circular Sculpture Display Item (Smart Pedestal & Staggered Proximity Logic) ---
interface CircularSculptureDisplayProps {
  artwork: Artwork;
  index: number;
  priorityRank: number;
  total: number;
  rotundaRadius: number;
  isFocused: boolean;
  locale: 'ckb' | 'ar' | 'en';
  onFocus: (artwork: Artwork, index: number, coords?: { x: number; y: number; z: number }) => void;
  onOpenModal: (artwork: Artwork) => void;
}

function CircularSculptureDisplay({
  artwork,
  index,
  priorityRank,
  total,
  rotundaRadius,
  isFocused,
  locale,
  onFocus,
  onOpenModal,
}: CircularSculptureDisplayProps) {
  const [hovered, setHovered] = useState(false);
  const meshRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  // Position along the circular ring facing inward toward origin (0, 0, 0)
  const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
  const x = Math.sin(angle) * rotundaRadius;
  const z = Math.cos(angle) * rotundaRadius;
  const rotY = angle + Math.PI; // Face the central VIP Kurdistan Flag

  const hasPedestal = artwork.hasPedestal !== false;
  const modelScale = typeof artwork.modelScale === 'number' && artwork.modelScale > 0 ? artwork.modelScale : 1.0;

  // ── Proximity-Based & Staggered Loading (Immediate for closest 4 near entrance) ──
  const [isClose, setIsClose] = useState(() => priorityRank < 4 || isFocused);
  const frameCounter = useRef(index % 10); // Stagger distance checks across frames

  useFrame(({ camera }, delta) => {
    frameCounter.current++;
    if (frameCounter.current % 10 === 0 || isFocused) {
      const dx = camera.position.x - x;
      const dz = camera.position.z - z;
      const distSq = dx * dx + dz * dz;

      // Hysteresis: mount within 18m, unmount beyond 24m (unless focused)
      const LOAD_DIST_SQ = 18 * 18;
      const UNLOAD_DIST_SQ = 24 * 24;

      if (!isClose && (distSq < LOAD_DIST_SQ || isFocused)) {
        setIsClose(true);
      } else if (isClose && distSq > UNLOAD_DIST_SQ && !isFocused) {
        setIsClose(false);
      }
    }

    // Interactive visual feedback
    if (meshRef.current) {
      const targetScale = hovered || isFocused ? 1.03 : 1.0;
      meshRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), delta * 8);
    }
    if (lightRef.current) {
      const targetIntensity = hovered || isFocused ? 26 : 14;
      lightRef.current.intensity = THREE.MathUtils.lerp(lightRef.current.intensity, targetIntensity, delta * 6);
    }
  });

  const isModelActive = useStaggeredProximityLoad({
    isClose,
    isFocused,
    priorityRank,
    immediateCount: 4,
  });

  const plaqueText = useMemo(() => {
    const title = artwork?.title?.[locale] || artwork?.title?.ckb || artwork?.title?.en || '';
    const artist = artwork?.artist?.[locale] || artwork?.artist?.ckb || artwork?.artist?.en || '';
    return `${title} • ${artist} • ${artwork.year}`;
  }, [artwork, locale]);

  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      {/* Overhead Warm Focused Gallery Luminaire (Desktop proximity only to reduce mobile GPU light load) */}
      {(isModelActive || hovered) &&
        !(
          typeof window !== 'undefined' &&
          (window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches)
        ) && (
        <pointLight
          ref={lightRef}
          position={[0, 3.4, 0.4]}
          intensity={hovered || isFocused ? 34 : 20}
          distance={6.2}
          decay={2}
          color={hovered || isFocused ? '#fff7e0' : '#fff5d8'}
        />
      )}

      {/* Visual Assembly */}
      <group ref={meshRef}>
        {/* Generous Clickable Hit Target (ONLY interactive raycast recipient) */}
        <mesh
          position={[0, hasPedestal ? 1.04 + 0.6 * modelScale : 0.6 * modelScale, 0]}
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
            const targetY = hasPedestal ? 1.04 + 0.45 * modelScale : Math.max(0.6, 0.45 * modelScale);
            onFocus(artwork, index, { x, y: targetY, z });
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onOpenModal(artwork);
          }}
        >
          <cylinderGeometry
            args={[
              0.7 * Math.max(1, modelScale * 0.7),
              0.7 * Math.max(1, modelScale * 0.7),
              Math.max(1.6, (hasPedestal ? 1.4 : 1.2) * modelScale),
              16,
            ]}
          />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* ── CONDITIONAL PEDESTAL SYSTEM ── */}
        {hasPedestal ? (
          <>
            {/* Lightweight Floor & Pedestal Contact Shadows */}
            <PedestalContactShadow position={[0, 0.003, 0]} radius={0.78} opacity={0.65} />

            {/* 1. Raised Classical White Marble Pedestal */}
            <WhiteMarblePedestal position={[0, 0.52, 0]} />

            {/* Lightweight Contact Shadow atop Marble Slab */}
            <PedestalContactShadow position={[0, 1.043, 0]} radius={0.42} opacity={0.5} />

            {/* Model sitting gracefully atop the pedestal with individual Suspense */}
            <group position={[0, 1.04, 0]}>
              {artwork.modelUrl && !artwork.modelUrl.startsWith('idb://') ? (
                <SmartGLBModel
                  url={artwork.modelUrl}
                  scaleMultiplier={modelScale}
                  targetBoxSize={0.85}
                  fallback={
                    <SculpturePlaceholderShape
                      artwork={artwork}
                      scaleMultiplier={modelScale}
                      isDistant={!isModelActive}
                    />
                  }
                />
              ) : (
                <SculpturePlaceholderShape
                  artwork={artwork}
                  scaleMultiplier={modelScale}
                />
              )}
            </group>

            {/* Brass Exhibition Plaque on Front Face of Pedestal */}
            <group position={[0, 0.48, 0.51]}>
              <mesh position={[0, 0, 0]} raycast={() => null}>
                <boxGeometry args={[0.82, 0.22, 0.015]} />
                <meshStandardMaterial color="#8C7326" metalness={0.9} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0, 0.01]} raycast={() => null}>
                <boxGeometry args={[0.78, 0.18, 0.012]} />
                <meshStandardMaterial
                  color={hovered || isFocused ? '#F5D77F' : '#D4AF37'}
                  emissive={hovered || isFocused ? '#D4AF37' : '#B8860B'}
                  emissiveIntensity={hovered || isFocused ? 0.35 : 0.15}
                  metalness={0.8}
                  roughness={0.25}
                />
              </mesh>
              <Text
                position={[0, 0, 0.02]}
                fontSize={0.052}
                color="#0A0A0C"
                anchorX="center"
                anchorY="middle"
                maxWidth={0.74}
                textAlign="center"
                raycast={() => null}
              >
                {plaqueText}
              </Text>
            </group>
          </>
        ) : (
          <>
            {/* Lightweight Floor Contact Shadow under Monument */}
            <PedestalContactShadow position={[0, 0.003, 0]} radius={0.95 * Math.max(1, modelScale * 0.7)} opacity={0.62} />

            {/* 2. Direct Floor-Standing Massive Sculpture (NO Pedestal) */}
            <group position={[0, 0.0, 0]}>
              {artwork.modelUrl && !artwork.modelUrl.startsWith('idb://') ? (
                <SmartGLBModel
                  url={artwork.modelUrl}
                  scaleMultiplier={modelScale}
                  targetBoxSize={0.85}
                  fallback={
                    <SculpturePlaceholderShape
                      artwork={artwork}
                      scaleMultiplier={modelScale}
                      isDistant={!isModelActive}
                    />
                  }
                />
              ) : (
                <SculpturePlaceholderShape
                  artwork={artwork}
                  scaleMultiplier={modelScale}
                />
              )}
            </group>

            {/* Classical Angled Floor Stanchion Plaque */}
            <group position={[0, 0.02, 0.65]} rotation={[-Math.PI / 6, 0, 0]}>
              <mesh position={[0, 0.12, 0]} raycast={() => null}>
                <boxGeometry args={[0.82, 0.22, 0.02]} />
                <meshStandardMaterial color="#f0ece1" roughness={0.3} metalness={0.1} />
              </mesh>
              <mesh position={[0, 0.12, 0.012]} raycast={() => null}>
                <boxGeometry args={[0.78, 0.18, 0.01]} />
                <meshStandardMaterial
                  color={hovered || isFocused ? '#F5D77F' : '#D4AF37'}
                  emissive={hovered || isFocused ? '#D4AF37' : '#B8860B'}
                  emissiveIntensity={hovered || isFocused ? 0.3 : 0.15}
                  metalness={0.8}
                  roughness={0.25}
                />
              </mesh>
              <Text
                position={[0, 0.12, 0.022]}
                fontSize={0.05}
                color="#0A0A0C"
                anchorX="center"
                anchorY="middle"
                maxWidth={0.74}
                textAlign="center"
                raycast={() => null}
              >
                {plaqueText}
              </Text>
            </group>
          </>
        )}
      </group>
    </group>
  );
}

// --- Classical Roman Corinthian Marble Column ---
function RomanRotundaColumn({ angle, radius }: { angle: number; radius: number }) {
  const x = Math.sin(angle) * radius;
  const z = Math.cos(angle) * radius;

  return (
    <group position={[x, 0, z]}>
      {/* Plinth Base */}
      <mesh position={[0, 0.1, 0]} raycast={() => null}>
        <boxGeometry args={[0.42, 0.2, 0.42]} />
        <meshStandardMaterial color="#f0ece1" roughness={0.35} metalness={0.1} />
      </mesh>
      {/* Fluted Column Shaft */}
      <mesh position={[0, 2.7, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.13, 0.155, 5.0, 18]} />
        <meshStandardMaterial color="#faf7f0" roughness={0.28} metalness={0.06} />
      </mesh>
      {/* Golden Astragal Ring */}
      <mesh position={[0, 1.8, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[0.165, 0.016, 8, 24]} />
        <meshBasicMaterial color="#D4AF37" />
      </mesh>
      {/* Tuscan/Corinthian Capital */}
      <mesh position={[0, 5.25, 0]} raycast={() => null}>
        <boxGeometry args={[0.44, 0.22, 0.44]} />
        <meshStandardMaterial color="#f0ece1" roughness={0.35} metalness={0.1} />
      </mesh>
    </group>
  );
}

// --- Grand Roman Circular Rotunda Architecture ---
function RotundaArchitecture({ radius }: { radius: number }) {
  const WALL_RADIUS = radius + 2.2;
  const ROOM_HEIGHT = 5.6;

  // 18 Classical Columns around the perimeter
  const COLUMN_COUNT = 18;
  const columnAngles = useMemo(() => {
    return Array.from({ length: COLUMN_COUNT }, (_, i) => (i / COLUMN_COUNT) * Math.PI * 2);
  }, [COLUMN_COUNT]);

  return (
    <group>
      {/* 1. Polished White Carrara Marble Floor */}
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
        <circleGeometry args={[WALL_RADIUS + 1.5, 64]} />
        <meshStandardMaterial color="#f7f4ee" roughness={0.18} metalness={0.08} />
      </mesh>

      {/* Concentric Gold Inlay Rings on Floor */}
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[2.55, 2.58, 48]} />
        <meshBasicMaterial color="#D4AF37" />
      </mesh>
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[radius * 0.72, radius * 0.726, 64]} />
        <meshBasicMaterial color="#C5A059" />
      </mesh>
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[radius + 0.8, radius + 0.81, 64]} />
        <meshBasicMaterial color="#D4AF37" />
      </mesh>

      {/* 2. Classical Travertine Cream Marble Walls */}
      <mesh position={[0, ROOM_HEIGHT / 2, 0]} raycast={() => null}>
        <cylinderGeometry args={[WALL_RADIUS, WALL_RADIUS, ROOM_HEIGHT, 64, 1, true]} />
        <meshStandardMaterial color="#eae5da" roughness={0.65} metalness={0.05} side={THREE.BackSide} />
      </mesh>

      {/* Baseboards and Crown Rails */}
      <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[WALL_RADIUS - 0.02, 0.12, 6, 64]} />
        <meshStandardMaterial color="#ded7c8" roughness={0.4} metalness={0.1} />
      </mesh>
      <mesh position={[0, ROOM_HEIGHT - 0.08, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[WALL_RADIUS - 0.02, 0.1, 6, 64]} />
        <meshStandardMaterial color="#ded7c8" roughness={0.4} metalness={0.1} />
      </mesh>
      <mesh position={[0, ROOM_HEIGHT - 0.05, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[WALL_RADIUS - 0.015, 0.025, 6, 64]} />
        <meshBasicMaterial color="#D4AF37" />
      </mesh>

      {/* 3. Grand Roman Pantheon Ceiling with Central Open Oculus */}
      <mesh position={[0, ROOM_HEIGHT, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[1.4, WALL_RADIUS, 64]} />
        <meshStandardMaterial color="#f2eee6" roughness={0.7} side={THREE.DoubleSide} />
      </mesh>

      {/* Oculus Golden Ring Trim */}
      <mesh position={[0, ROOM_HEIGHT - 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[1.4, 0.045, 8, 48]} />
        <meshStandardMaterial color="#D4AF37" roughness={0.2} metalness={0.9} />
      </mesh>

      {/* Luminous Sky Oculus Disc */}
      <mesh position={[0, ROOM_HEIGHT + 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[1.4, 48]} />
        <meshBasicMaterial color="#fffbee" />
      </mesh>

      {/* Direct Daylight Pouring Down from the Oculus */}
      <directionalLight position={[0, ROOM_HEIGHT + 3, 0]} intensity={2.2} color="#fff6ea" />

      {/* Classical Roman Columns framing the rotunda perimeter */}
      {columnAngles.map((ang, i) => (
        <RomanRotundaColumn key={`col-${i}`} angle={ang} radius={WALL_RADIUS - 0.35} />
      ))}
    </group>
  );
}

// --- Floating 3D Title Plaque ---
function FloatingRotundaTitle({ radius }: { radius: number }) {
  const ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.position.y = 4.2 + Math.sin(clock.getElapsedTime() * 0.5) * 0.03;
    }
  });

  return (
    <group ref={ref} position={[0, 4.2, -radius * 0.5]}>
      {/* Classical Roman Marble Cartouche Base */}
      <mesh position={[0, 0, -0.01]}>
        <planeGeometry args={[5.2, 0.8]} />
        <meshStandardMaterial
          color="#f6f2e9"
          roughness={0.25}
          metalness={0.08}
          transparent
          opacity={0.92}
        />
      </mesh>
      <mesh position={[0, 0, 0.002]}>
        <planeGeometry args={[5.1, 0.72]} />
        <meshBasicMaterial color="#D4AF37" transparent opacity={0.3} />
      </mesh>

      {/* Kurdish Title */}
      <Text
        position={[0, 0.16, 0.01]}
        fontSize={0.21}
        color="#4A3B12"
        anchorX="center"
        anchorY="middle"
        textAlign="center"
        maxWidth={5.0}
      >
        ئەمانە بەرهەمی پەیمانگەی هونەرە جوانەکانی چەمچەماڵە
      </Text>

      {/* Kurdish & English Subtitle */}
      <Text
        position={[0, -0.14, 0.01]}
        fontSize={0.11}
        color="#7A6832"
        anchorX="center"
        anchorY="middle"
        textAlign="center"
      >
        هۆڵی ڕۆتۆندای پەیکەرسازی • SCULPTURE & 3D ROTUNDA
      </Text>
    </group>
  );
}

// --- Dynamic Circular Camera Rig for Rotunda Exploration ---
interface CircularCameraRigProps {
  rotundaRadius: number;
  moveDirection: number;
  targetYaw: number;
  targetPitch: number;
  focusedArtworkIndex: number | null;
  sculptures: Artwork[];
  onUpdateActiveIndex: (index: number) => void;
  moveVector?: { x: number; y: number };
}

function CircularCameraRig({
  rotundaRadius,
  moveDirection,
  targetYaw,
  targetPitch,
  focusedArtworkIndex,
  sculptures,
  onUpdateActiveIndex,
  moveVector,
}: CircularCameraRigProps) {
  const currentYaw = useRef(0);
  const currentPitch = useRef(0);
  const currentPos = useRef(new THREE.Vector3(0, 1.65, rotundaRadius * 0.65));
  const velRef = useRef({ forward: 0, strafe: 0 });

  const BARRIER_RADIUS = 2.4;

  useFrame((state, delta) => {
    const safeDelta = Number.isFinite(delta) && delta > 0 ? Math.min(delta, 0.1) : 0.016;

    // 1. Rotation handling
    if (!Number.isFinite(currentYaw.current)) currentYaw.current = 0;
    if (!Number.isFinite(currentPitch.current)) currentPitch.current = 0;

    let targetRotYaw = targetYaw;
    let targetRotPitch = targetPitch;

    // If focused on a specific sculpture, calculate precise camera angle and position facing the artwork
    if (focusedArtworkIndex !== null && sculptures[focusedArtworkIndex]) {
      velRef.current.forward = 0;
      velRef.current.strafe = 0;
      const targetArt = sculptures[focusedArtworkIndex];
      const hasPedestal = targetArt.hasPedestal !== false;
      const targetScale = typeof targetArt.modelScale === 'number' && targetArt.modelScale > 0 ? targetArt.modelScale : 1.0;

      // Sculpture radial position & center height
      const angle = (focusedArtworkIndex / sculptures.length) * Math.PI * 2 - Math.PI / 2;
      const targetArtX = Math.sin(angle) * rotundaRadius;
      const targetArtZ = Math.cos(angle) * rotundaRadius;
      const targetArtY = hasPedestal ? 1.04 + 0.45 * targetScale : Math.max(0.6, 0.45 * targetScale);

      // Safe optimal camera position: inside the rotunda facing outward toward perimeter
      const camDist = 2.4 + (targetScale > 1 ? Math.min(2.5, (targetScale - 1) * 0.7) : 0);
      const camTargetX = Math.sin(angle) * (rotundaRadius - camDist);
      const camTargetZ = Math.cos(angle) * (rotundaRadius - camDist);
      const camTargetY = hasPedestal ? 1.65 : Math.max(1.35, 1.2 + 0.25 * targetScale);

      currentPos.current.x = THREE.MathUtils.damp(currentPos.current.x, camTargetX, 5.0, safeDelta);
      currentPos.current.y = THREE.MathUtils.damp(currentPos.current.y, camTargetY, 5.0, safeDelta);
      currentPos.current.z = THREE.MathUtils.damp(currentPos.current.z, camTargetZ, 5.0, safeDelta);

      // Camera looks outward toward perimeter directly framing the sculpture center
      targetRotYaw = angle + Math.PI;
      targetRotPitch = Math.atan2(targetArtY - camTargetY, camDist);
    } else {
      // Return camera height to standing eye-level when un-focused
      currentPos.current.y = THREE.MathUtils.damp(currentPos.current.y, 1.65, 5.0, safeDelta);

      // 2. Smooth damped free walk along camera's gaze direction
      const rawMoveY = moveVector && moveVector.y !== 0
        ? moveVector.y
        : (moveDirection !== 0 ? -moveDirection : 0);
      const rawMoveX = moveVector?.x ?? 0;

      const WALKING_SPEED = 7.5;
      velRef.current.forward = THREE.MathUtils.damp(velRef.current.forward, rawMoveY * WALKING_SPEED, 8.5, safeDelta);
      velRef.current.strafe = THREE.MathUtils.damp(velRef.current.strafe, rawMoveX * WALKING_SPEED, 8.5, safeDelta);

      if (Math.abs(velRef.current.forward) < 0.002 && rawMoveY === 0) velRef.current.forward = 0;
      if (Math.abs(velRef.current.strafe) < 0.002 && rawMoveX === 0) velRef.current.strafe = 0;

      if (velRef.current.forward !== 0 || velRef.current.strafe !== 0) {
        const forwardStep = velRef.current.forward * safeDelta;
        const strafeStep = velRef.current.strafe * safeDelta;

        const forwardDirX = -Math.sin(currentYaw.current);
        const forwardDirZ = -Math.cos(currentYaw.current);

        const strafeDirX = Math.cos(currentYaw.current);
        const strafeDirZ = -Math.sin(currentYaw.current);

        let nextX = currentPos.current.x + forwardDirX * forwardStep + strafeDirX * strafeStep;
        let nextZ = currentPos.current.z + forwardDirZ * forwardStep + strafeDirZ * strafeStep;

        const nextDist = Math.hypot(nextX, nextZ) || 0.001;
        const maxDist = rotundaRadius - 0.9;
        const minDist = BARRIER_RADIUS + 0.6; // Cannot walk into the VIP Flag barrier

        // Clamp smoothly along the radial boundary instead of dead-stopping movement
        if (nextDist > maxDist) {
          nextX = (nextX / nextDist) * maxDist;
          nextZ = (nextZ / nextDist) * maxDist;
        } else if (nextDist < minDist) {
          nextX = (nextX / nextDist) * minDist;
          nextZ = (nextZ / nextDist) * minDist;
        }

        currentPos.current.x = nextX;
        currentPos.current.z = nextZ;
      }
    }

    // Smooth shortest-path rotation interpolation
    const safeTargetYaw = Number.isFinite(targetRotYaw) ? targetRotYaw : 0;
    const safeTargetPitch = Number.isFinite(targetRotPitch)
      ? THREE.MathUtils.clamp(targetRotPitch, -Math.PI / 4, Math.PI / 4)
      : 0;

    let yawDiff = (safeTargetYaw - currentYaw.current) % (Math.PI * 2);
    if (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    const effectiveYaw = currentYaw.current + yawDiff;

    const damping = focusedArtworkIndex !== null ? 7.0 : 9.0;
    currentYaw.current = THREE.MathUtils.damp(currentYaw.current, effectiveYaw, damping, safeDelta);
    currentPitch.current = THREE.MathUtils.damp(currentPitch.current, safeTargetPitch, damping, safeDelta);

    if (!Number.isFinite(currentYaw.current)) currentYaw.current = 0;
    if (!Number.isFinite(currentPitch.current)) currentPitch.current = 0;

    // Apply to Three.js camera
    state.camera.position.copy(currentPos.current);
    state.camera.rotation.set(currentPitch.current, currentYaw.current, 0, 'YXZ');

    // Update active closest sculpture index for HUD
    if (focusedArtworkIndex === null && sculptures.length > 0) {
      let closestIdx = 0;
      let minDistance = Infinity;

      for (let i = 0; i < sculptures.length; i++) {
        const angle = (i / sculptures.length) * Math.PI * 2 - Math.PI / 2;
        const ax = Math.sin(angle) * rotundaRadius;
        const az = Math.cos(angle) * rotundaRadius;

        const dist = Math.hypot(currentPos.current.x - ax, currentPos.current.z - az);
        if (dist < minDistance) {
          minDistance = dist;
          closestIdx = i;
        }
      }
      onUpdateActiveIndex(closestIdx);
    }
  });

  return null;
}

// --- Main Sculpture Scene Component Export ---
export interface SculptureSceneProps {
  artworks: Artwork[];
  locale: 'ckb' | 'ar' | 'en';
  targetZ: number;
  moveDirection: number;
  targetYaw: number;
  targetPitch: number;
  focusedArtworkIndex?: number | null;
  onUpdateTargetZ: (z: number) => void;
  onUpdateActiveIndex: (index: number) => void;
  onFocusArtwork?: (artwork: Artwork, index: number, coords?: { x: number; y: number; z: number }) => void;
  onOpenModal?: (artwork: Artwork) => void;
  moveVector?: { x: number; y: number };
}

export function SculptureScene({
  artworks,
  locale,
  moveDirection,
  targetYaw,
  targetPitch,
  focusedArtworkIndex = null,
  onUpdateActiveIndex,
  onFocusArtwork,
  onOpenModal,
  moveVector,
}: SculptureSceneProps) {
  // Filter artworks that belong to sculpture department or feature 3D models
  const sculptureArtworks = useMemo(() => {
    if (artworks.length > 0 && artworks.every((a) => a.department === 'sculpture' || getArtworkDepartment(a) === 'sculpture')) {
      return artworks;
    }
    const sculpts = artworks.filter(
      (a) => a.department === 'sculpture' || getArtworkDepartment(a) === 'sculpture' || Boolean(a.has3DModel && a.modelUrl) || a.category === 'sculpture' || a.category === 'ceramics'
    );
    return sculpts.length >= 2 ? sculpts : artworks;
  }, [artworks]);

  // Dynamically calculate rotunda radius based on sculpture count
  const rotundaRadius = useMemo(() => {
    return Math.max(8.0, sculptureArtworks.length * 1.8);
  }, [sculptureArtworks.length]);

  // Rank sculptures by proximity to visitor spawn point so closest 4 load immediately
  const spawnPriorityRanks = useMemo(() => {
    const spawnX = 0;
    const spawnZ = rotundaRadius * 0.65;
    const total = sculptureArtworks.length;
    const indexedDist = sculptureArtworks.map((_, idx) => {
      const angle = (idx / Math.max(1, total)) * Math.PI * 2 - Math.PI / 2;
      const sx = Math.sin(angle) * rotundaRadius;
      const sz = Math.cos(angle) * rotundaRadius;
      return { idx, distSq: (sx - spawnX) ** 2 + (sz - spawnZ) ** 2 };
    });
    indexedDist.sort((a, b) => a.distSq - b.distSq);
    const ranks = new Array<number>(total);
    indexedDist.forEach((item, rank) => {
      ranks[item.idx] = rank;
    });
    return ranks;
  }, [sculptureArtworks, rotundaRadius]);

  // Clear GLB GPU cache on unmount when leaving Sculpture Hall
  useEffect(() => {
    const urls = sculptureArtworks.map((a) => a.modelUrl);
    return () => {
      clearHallGLBCache(urls);
    };
  }, [sculptureArtworks]);

  const handleFocus = useCallback(
    (artwork: Artwork, index: number, coords?: { x: number; y: number; z: number }) => {
      if (onFocusArtwork) {
        onFocusArtwork(artwork, index, coords);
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
      {/* 1. Bright Classical Roman Travertine & Carrara Marble Atmosphere */}
      <color attach="background" args={['#ece7df']} />
      <fog attach="fog" args={['#ece7df', rotundaRadius * 0.9, rotundaRadius * 2.4]} />

      {/* 2. Soft Studio Lighting Setup (Bright, High-Key, Lightweight Floor Contact Shadows instead of costly shadow maps) */}
      <ambientLight intensity={1.4} color="#fffcf5" />

      {/* Key Light: Elevated warm daylight studio spotlight */}
      <directionalLight
        position={[rotundaRadius * 0.45, 14, rotundaRadius * 0.35]}
        intensity={2.3}
        color="#fffbf2"
      />

      {/* Fill Light: Soft cool-white opposing light to eliminate black crevices */}
      <directionalLight
        position={[-rotundaRadius * 0.45, 12, -rotundaRadius * 0.35]}
        intensity={1.35}
        color="#f5f8ff"
      />

      {/* Rim / Silhouette Light: Accentuates sculpture contours & marble columns */}
      <directionalLight
        position={[0, 13, -rotundaRadius * 0.5]}
        intensity={1.1}
        color="#fff9ea"
      />

      {/* Sky & Floor Bounce Light: Warm Carrara marble floor bounce */}
      <hemisphereLight args={['#ffffff', '#e8dfd3', 1.2]} />

      {/* Central Oculus Volumetric Down-Light */}
      <pointLight position={[0, 8, 0]} intensity={45} distance={rotundaRadius * 1.5} decay={2} color="#fff6e2" />

      {/* 2. Free-Look & Circular Rotunda Camera Rig */}
      <CircularCameraRig
        rotundaRadius={rotundaRadius}
        moveDirection={moveDirection}
        targetYaw={targetYaw}
        targetPitch={targetPitch}
        focusedArtworkIndex={focusedArtworkIndex}
        sculptures={sculptureArtworks}
        onUpdateActiveIndex={onUpdateActiveIndex}
        moveVector={moveVector}
      />

      {/* 3. Grand Roman Classical Rotunda Architecture */}
      <RotundaArchitecture radius={rotundaRadius} />

      {/* 4. Floating 3D Title Inscription */}
      <FloatingRotundaTitle radius={rotundaRadius} />

      {/* 5. The VIP Flag Centerpiece at (0, 0, 0) with Stanchions & Velvet Ropes */}
      <VIPFlagCenterpiece />

      {/* 6. Sculptures in a Circular Ring with Smart Conditional Pedestals */}
      {sculptureArtworks.map((art, idx) => (
        <CircularSculptureDisplay
          key={art.id}
          artwork={art}
          index={idx}
          priorityRank={spawnPriorityRanks[idx] ?? idx}
          total={sculptureArtworks.length}
          rotundaRadius={rotundaRadius}
          isFocused={focusedArtworkIndex === idx}
          locale={locale}
          onFocus={handleFocus}
          onOpenModal={handleModal}
        />
      ))}
    </>
  );
}
