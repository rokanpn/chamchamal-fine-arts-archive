'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Text, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { SculptureDoor } from './SculptureDoor';
import { PaintingDoor } from './PaintingDoor';
import { withCacheBust } from '@/lib/cacheBust';

const KURDISH_FONT = withCacheBust('/fonts/NotoSansArabic-Bold.ttf');

// Shared Scene Type Declaration
export type SceneType = 'lobby' | 'painting' | 'sculpture' | 'ceramics' | 'mixed';
export type LobbyHallId = 'painting' | 'sculpture' | 'ceramics';

// --- Compact Spatial Constants (Intimate Roman Vestibule) ---
const LOBBY_RADIUS = 3.6;
const LOBBY_HEIGHT = 3.8;
const ROTUNDA_SEGMENTS = 48;
const DOOR_DIST = LOBBY_RADIUS - 0.28;

const LOBBY_DOORS: { id: LobbyHallId; angle: number }[] = [
  { id: 'painting', angle: 0 },
  { id: 'sculpture', angle: -Math.PI / 4 },
  { id: 'ceramics', angle: Math.PI / 4 },
];

// --- Free-Look & Walkable Lobby Camera Rig + Proximity Detector ---
interface LobbyFreeLookRigProps {
  targetYaw: number;
  targetPitch: number;
  moveDirection?: number;
  moveVector?: { x: number; y: number };
  onProximityDoorChange?: (door: LobbyHallId | null) => void;
}

function LobbyFreeLookRig({
  targetYaw,
  targetPitch,
  moveDirection = 0,
  moveVector,
  onProximityDoorChange,
}: LobbyFreeLookRigProps) {
  const currentYaw = useRef(0);
  const currentPitch = useRef(0);
  const posRef = useRef(new THREE.Vector3(0, 1.6, 0.4));
  const velRef = useRef({ forward: 0, strafe: 0 });
  const lastProximityRef = useRef<LobbyHallId | null>(null);
  const frameCountRef = useRef(0);

  useFrame((state, delta) => {
    const safeDelta = Number.isFinite(delta) && delta > 0 ? Math.min(delta, 0.1) : 0.016;

    if (!Number.isFinite(currentYaw.current)) currentYaw.current = 0;
    if (!Number.isFinite(currentPitch.current)) currentPitch.current = 0;

    const safeTargetYaw = Number.isFinite(targetYaw) ? targetYaw : 0;
    const safeTargetPitch = Number.isFinite(targetPitch)
      ? THREE.MathUtils.clamp(targetPitch, -Math.PI / 4, Math.PI / 4)
      : 0;

    let yawDiff = (safeTargetYaw - currentYaw.current) % (Math.PI * 2);
    if (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    const effectiveTargetYaw = currentYaw.current + yawDiff;

    currentYaw.current = THREE.MathUtils.damp(currentYaw.current, effectiveTargetYaw, 8.5, safeDelta);
    currentPitch.current = THREE.MathUtils.damp(currentPitch.current, safeTargetPitch, 8.5, safeDelta);

    if (!Number.isFinite(currentYaw.current)) currentYaw.current = 0;
    if (!Number.isFinite(currentPitch.current)) currentPitch.current = 0;

    // Optional smooth lobby walking toward doors (for proximity walk-in prompt)
    const rawMoveY =
      moveVector && moveVector.y !== 0
        ? moveVector.y
        : moveDirection !== 0
        ? -moveDirection
        : 0;
    const rawMoveX = moveVector?.x ?? 0;

    const WALK_SPEED = 4.2;
    velRef.current.forward = THREE.MathUtils.damp(velRef.current.forward, rawMoveY * WALK_SPEED, 8.5, safeDelta);
    velRef.current.strafe = THREE.MathUtils.damp(velRef.current.strafe, rawMoveX * WALK_SPEED, 8.5, safeDelta);

    if (Math.abs(velRef.current.forward) < 0.002 && rawMoveY === 0) velRef.current.forward = 0;
    if (Math.abs(velRef.current.strafe) < 0.002 && rawMoveX === 0) velRef.current.strafe = 0;

    if (velRef.current.forward !== 0 || velRef.current.strafe !== 0) {
      const fStep = velRef.current.forward * safeDelta;
      const sStep = velRef.current.strafe * safeDelta;

      const fX = -Math.sin(currentYaw.current);
      const fZ = -Math.cos(currentYaw.current);
      const sX = Math.cos(currentYaw.current);
      const sZ = -Math.sin(currentYaw.current);

      let nextX = posRef.current.x + fX * fStep + sX * sStep;
      let nextZ = posRef.current.z + fZ * fStep + sZ * sStep;

      const maxR = LOBBY_RADIUS - 0.85;
      const dist = Math.hypot(nextX, nextZ) || 0.001;
      if (dist > maxR) {
        nextX = (nextX / dist) * maxR;
        nextZ = (nextZ / dist) * maxR;
      }

      posRef.current.x = nextX;
      posRef.current.z = nextZ;
    }

    state.camera.position.copy(posRef.current);
    state.camera.rotation.set(currentPitch.current, currentYaw.current, 0, 'YXZ');

    // Proximity check every 6 frames: highlight Quick-Enter when within ~1.8m of any door
    frameCountRef.current++;
    if (onProximityDoorChange && frameCountRef.current % 6 === 0) {
      let nearest: LobbyHallId | null = null;
      let minDist = 1.85;
      for (const d of LOBBY_DOORS) {
        const dx = Math.sin(d.angle) * DOOR_DIST - posRef.current.x;
        const dz = -Math.cos(d.angle) * DOOR_DIST - posRef.current.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= minDist) {
          minDist = dist;
          nearest = d.id;
        }
      }
      if (nearest !== lastProximityRef.current) {
        lastProximityRef.current = nearest;
        onProximityDoorChange(nearest);
      }
    }
  });

  return null;
}

// --- Procedural Carved Terracotta & Limestone Door Texture for Ceramics Hall ---
function createCeramicsDoorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const w = canvas.width;
  const h = canvas.height;

  // Outer dark bronze casing & warm travertine header
  const casingGrad = ctx.createLinearGradient(0, 0, w, h);
  casingGrad.addColorStop(0, '#5a3222');
  casingGrad.addColorStop(0.5, '#3b2116');
  casingGrad.addColorStop(1, '#26140d');
  ctx.fillStyle = casingGrad;
  ctx.fillRect(0, 0, w, h);

  // Upper carved limestone cartouche header (matches architecture of Sculpture/Painting doors)
  ctx.fillStyle = '#e7dac6';
  ctx.fillRect(36, 28, w - 72, 228);
  ctx.strokeStyle = '#9c4d35';
  ctx.lineWidth = 6;
  ctx.strokeRect(46, 38, w - 92, 208);

  // Subtle brass inlay inside header
  ctx.strokeStyle = '#c89b54';
  ctx.lineWidth = 2;
  ctx.strokeRect(58, 50, w - 116, 184);

  // Main Terracotta Clay & Glazed Timber Door Body
  const panelGrad = ctx.createLinearGradient(0, 280, w, h - 36);
  panelGrad.addColorStop(0, '#a8553b');
  panelGrad.addColorStop(0.5, '#8f432c');
  panelGrad.addColorStop(1, '#6f3220');
  ctx.fillStyle = panelGrad;
  ctx.fillRect(46, 284, w - 92, h - 320);

  // Inner carved relief trim
  ctx.strokeStyle = '#c89b54';
  ctx.lineWidth = 5;
  ctx.strokeRect(64, 304, w - 128, h - 360);

  // 4 Sculpted Ceramic Amphora Relief Panels
  const drawPanel = (px: number, py: number, pw: number, ph: number) => {
    const g = ctx.createLinearGradient(px, py, px + pw, py + ph);
    g.addColorStop(0, '#c67456');
    g.addColorStop(1, '#8c442d');
    ctx.fillStyle = g;
    ctx.fillRect(px, py, pw, ph);

    ctx.strokeStyle = '#5c2818';
    ctx.lineWidth = 4;
    ctx.strokeRect(px, py, pw, ph);

    ctx.strokeStyle = '#dfb87c';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 10, py + 10, pw - 20, ph - 20);

    // Stylized pottery amphora silhouette inside relief
    const cx = px + pw / 2;
    const cy = py + ph / 2;
    ctx.fillStyle = 'rgba(244, 229, 206, 0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, pw * 0.22, ph * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - pw * 0.08, cy - ph * 0.28, pw * 0.16, ph * 0.16);
    ctx.beginPath();
    ctx.ellipse(cx, cy - ph * 0.28, pw * 0.12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  const colW = (w - 196) / 2;
  const rowH = (h - 460) / 2;
  drawPanel(84, 330, colW, rowH);
  drawPanel(w - 84 - colW, 330, colW, rowH);
  drawPanel(84, 330 + rowH + 64, colW, rowH);
  drawPanel(w - 84 - colW, 330 + rowH + 64, colW, rowH);

  // Center circular brass rosette halo behind ring knocker
  ctx.fillStyle = '#4e271a';
  ctx.beginPath();
  ctx.arc(w / 2, 284 + (h - 320) / 2 + 24, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c89b54';
  ctx.lineWidth = 5;
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

// --- Scaled Classical Ceramics Hall Portal Component (Carved Terracotta & Brass) ---
interface CeramicsDoorProps {
  hovered: boolean;
}

function CeramicsDoor({ hovered }: CeramicsDoorProps) {
  const [texture, setTexture] = useState<THREE.CanvasTexture | null>(null);
  const ringRef = useRef<THREE.Group>(null);

  useEffect(() => {
    const tex = createCeramicsDoorTexture();
    setTexture(tex);
    return () => {
      tex.dispose();
    };
  }, []);

  const doorHeight = 2.0;
  const doorWidth = Number((doorHeight * (297 / 535)).toFixed(3)); // ~1.11m
  const doorDepth = 0.04;
  const centerY = doorHeight / 2 + 0.12;

  useFrame((state, delta) => {
    if (ringRef.current) {
      if (hovered) {
        const t = state.clock.getElapsedTime() * 7;
        const targetRot = Math.sin(t) * 0.14 + 0.06;
        ringRef.current.rotation.x = THREE.MathUtils.lerp(ringRef.current.rotation.x, targetRot, delta * 10);
      } else {
        ringRef.current.rotation.x = THREE.MathUtils.damp(ringRef.current.rotation.x, 0, 8, delta);
      }
    }
  });

  return (
    <group position={[0, centerY, 0.02]}>
      {/* 1. Door Physical Terracotta-Bronze Backing Slab */}
      <mesh position={[0, 0, 0]} raycast={() => null}>
        <boxGeometry args={[doorWidth + 0.02, doorHeight + 0.02, doorDepth]} />
        <meshStandardMaterial
          color={hovered ? '#7a3f2c' : '#5b2d1e'}
          roughness={0.72}
          metalness={0.14}
        />
      </mesh>

      {/* 2. Carved Terracotta & Limestone Door Face */}
      <mesh position={[0, 0, doorDepth / 2 + 0.002]} raycast={() => null}>
        <planeGeometry args={[doorWidth, doorHeight]} />
        {texture ? (
          <meshStandardMaterial
            map={texture}
            color="#ffffff"
            roughness={0.85}
            metalness={0.04}
            toneMapped={false}
          />
        ) : (
          <meshStandardMaterial color="#8f432c" roughness={0.8} />
        )}
      </mesh>

      {/* 3. Crisp Kurdish & English Plaque Text on Carved Top Cartouche */}
      <Text
        position={[0, doorHeight * 0.422, doorDepth / 2 + 0.006]}
        fontSize={0.102}
        font={KURDISH_FONT}
        direction="rtl"
        color="#3b1a10"
        anchorX="center"
        anchorY="middle"
        maxWidth={doorWidth * 0.84}
        raycast={() => null}
      >
        بەشی سیرامیک
      </Text>
      <Text
        position={[0, doorHeight * 0.352, doorDepth / 2 + 0.006]}
        fontSize={0.052}
        color="#733925"
        anchorX="center"
        anchorY="middle"
        maxWidth={doorWidth * 0.84}
        raycast={() => null}
      >
        Ceramics Hall
      </Text>

      {/* 4. Scaled 3D Satin-Brass Knocker Ring */}
      <group position={[0, -0.06, doorDepth / 2 + 0.006]}>
        <mesh position={[0, 0, 0.004]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.075, 0.08, 0.012, 24]} />
          <meshStandardMaterial
            color={hovered ? '#e6be6c' : '#C9A24B'}
            roughness={0.28}
            metalness={0.9}
          />
        </mesh>
        <group ref={ringRef} position={[0, 0.01, 0.014]}>
          <mesh position={[0, -0.045, 0]} raycast={() => null}>
            <torusGeometry args={[0.05, 0.011, 12, 24]} />
            <meshStandardMaterial
              color={hovered ? '#f3d184' : '#d6b05c'}
              roughness={0.24}
              metalness={0.92}
            />
          </mesh>
        </group>
      </group>

      {/* 5. Warm Glazed Terracotta Door Spotlight */}
      <pointLight
        position={[0, doorHeight * 0.25, 0.65]}
        intensity={hovered ? 14 : 7}
        distance={3.6}
        decay={2}
        color={hovered ? '#fff2dd' : '#ffe4c4'}
      />
    </group>
  );
}

// --- Scaled Classical Museum Portal Component ---
interface DoorPortalProps {
  angle: number;
  label: string;
  subLabel: string;
  accentColor: string;
  scene: LobbyHallId;
  onNavigate: (scene: LobbyHallId) => void;
  registerHitbox: (scene: LobbyHallId, mesh: THREE.Mesh | null) => void;
}

function DoorPortal({
  angle,
  accentColor,
  scene,
  onNavigate,
  registerHitbox,
}: DoorPortalProps) {
  const [hovered, setHovered] = useState(false);
  const frameRef = useRef<THREE.Group>(null);
  const glowRef = useRef<THREE.PointLight>(null);
  const hitboxRef = useRef<THREE.Mesh>(null);
  const pointerDownRef = useRef<{ x: number; y: number; time: number } | null>(null);

  useEffect(() => {
    if (hitboxRef.current) {
      hitboxRef.current.userData = { doorHall: scene };
    }
    registerHitbox(scene, hitboxRef.current);
    return () => registerHitbox(scene, null);
  }, [scene, registerHitbox]);

  // Position snugly along the compact rotunda perimeter facing the visitor
  const doorX = Math.sin(angle) * DOOR_DIST;
  const doorZ = -Math.cos(angle) * DOOR_DIST;
  const rotY = -angle;

  // Large front hitbox proportions per door for zero-miss desktop & mobile clicks
  const hitboxWidth = scene === 'painting' ? 2.5 : 1.75;
  const hitboxHeight = 2.55;
  const hitboxY = 1.25;

  useFrame((_, delta) => {
    if (frameRef.current) {
      const targetScale = hovered ? 1.025 : 1.0;
      frameRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), delta * 8);
    }
    if (glowRef.current) {
      const targetIntensity = hovered ? 18 : 7;
      glowRef.current.intensity = THREE.MathUtils.lerp(glowRef.current.intensity, targetIntensity, delta * 6);
    }
  });

  return (
    <group position={[doorX, 0, doorZ]} rotation={[0, rotY, 0]}>
      {/* Warm Ambient Doorway Illumination */}
      <pointLight
        ref={glowRef}
        position={[0, 1.4, 0.45]}
        intensity={7}
        distance={4.2}
        decay={2}
        color={accentColor}
      />

      {/* Visual Door Assembly */}
      <group ref={frameRef}>
        {/* Generous Front Raycast & R3F Touch/Click Hitbox */}
        <mesh
          ref={hitboxRef}
          position={[0, hitboxY, 0.18]}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHovered(false);
            pointerDownRef.current = null;
            document.body.style.cursor = 'auto';
          }}
          onPointerDown={(e) => {
            pointerDownRef.current = { x: e.clientX, y: e.clientY, time: performance.now() };
          }}
          onPointerUp={(e) => {
            const start = pointerDownRef.current;
            pointerDownRef.current = null;
            if (!start) return;
            const moveDist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
            if (moveDist < 12) {
              e.stopPropagation();
              onNavigate(scene);
            }
          }}
          onClick={(e) => {
            e.stopPropagation();
            onNavigate(scene);
          }}
        >
          <boxGeometry args={[hitboxWidth, hitboxHeight, 0.85]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* Floor Plinth / Threshold */}
        <mesh position={[0, 0.04, 0.03]} raycast={() => null}>
          <boxGeometry args={[hitboxWidth + 0.1, 0.08, 0.16]} />
          <meshStandardMaterial
            color={hovered ? '#443628' : '#2e251d'}
            roughness={0.65}
            metalness={0.2}
          />
        </mesh>

        {/* Dedicated High-Performance Doors per Department */}
        {scene === 'sculpture' ? (
          <SculptureDoor hovered={hovered} />
        ) : scene === 'painting' ? (
          <PaintingDoor hovered={hovered} />
        ) : (
          <CeramicsDoor hovered={hovered} />
        )}

        {/* Hover CTA Badge (raycast disabled so clicks never get blocked) */}
        {hovered && (
          <group position={[0, 1.15, 0.16]}>
            <mesh raycast={() => null}>
              <planeGeometry args={[0.84, 0.24]} />
              <meshBasicMaterial color="#0A0A0C" transparent opacity={0.9} />
            </mesh>
            <Text
              position={[0, 0, 0.01]}
              fontSize={0.084}
              color="#D4AF37"
              anchorX="center"
              anchorY="middle"
              font={KURDISH_FONT}
              direction="rtl"
              raycast={() => null}
            >
              چوونەژوورەوە ←
            </Text>
          </group>
        )}
      </group>
    </group>
  );
}

// --- Scaled Classical Roman Marble Column ---
function RomanColumn({ angle }: { angle: number }) {
  const r = LOBBY_RADIUS - 0.18;
  const colX = Math.sin(angle) * r;
  const colZ = -Math.cos(angle) * r;

  return (
    <group position={[colX, 0, colZ]}>
      <mesh position={[0, 0.07, 0]} raycast={() => null}>
        <boxGeometry args={[0.26, 0.14, 0.26]} />
        <meshStandardMaterial color="#f0ece1" roughness={0.35} metalness={0.1} />
      </mesh>
      <mesh position={[0, LOBBY_HEIGHT / 2, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.08, 0.095, LOBBY_HEIGHT - 0.28, 16]} />
        <meshStandardMaterial color="#faf7f0" roughness={0.28} metalness={0.06} />
      </mesh>
      <mesh position={[0, LOBBY_HEIGHT * 0.32, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[0.098, 0.012, 8, 20]} />
        <meshBasicMaterial color="#D4AF37" />
      </mesh>
      <mesh position={[0, LOBBY_HEIGHT - 0.12, 0]} raycast={() => null}>
        <boxGeometry args={[0.28, 0.14, 0.28]} />
        <meshStandardMaterial color="#f0ece1" roughness={0.35} metalness={0.1} />
      </mesh>
    </group>
  );
}

// --- Bright Roman Classical Architecture ---
function RomanRotundaArchitecture() {
  return (
    <group>
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[LOBBY_RADIUS + 0.5, ROTUNDA_SEGMENTS]} />
        <meshStandardMaterial color="#f6f3eb" roughness={0.18} metalness={0.08} />
      </mesh>

      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[LOBBY_RADIUS * 0.45, LOBBY_RADIUS * 0.456, 48]} />
        <meshBasicMaterial color="#D4AF37" />
      </mesh>
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[LOBBY_RADIUS * 0.88, LOBBY_RADIUS * 0.886, 48]} />
        <meshBasicMaterial color="#C5A059" />
      </mesh>

      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[0.62, 32]} />
        <meshStandardMaterial color="#ebe5d8" roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.007, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[0.58, 0.62, 32]} />
        <meshBasicMaterial color="#D4AF37" />
      </mesh>

      <mesh position={[0, LOBBY_HEIGHT / 2, 0]} raycast={() => null}>
        <cylinderGeometry args={[LOBBY_RADIUS, LOBBY_RADIUS, LOBBY_HEIGHT, ROTUNDA_SEGMENTS, 1, true]} />
        <meshStandardMaterial color="#eae5da" roughness={0.6} metalness={0.04} side={THREE.BackSide} />
      </mesh>

      <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[LOBBY_RADIUS - 0.015, 0.08, 6, ROTUNDA_SEGMENTS]} />
        <meshStandardMaterial color="#ded7c8" roughness={0.4} metalness={0.1} />
      </mesh>
      <mesh position={[0, LOBBY_HEIGHT - 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[LOBBY_RADIUS - 0.015, 0.07, 6, ROTUNDA_SEGMENTS]} />
        <meshStandardMaterial color="#ded7c8" roughness={0.4} metalness={0.1} />
      </mesh>
      <mesh position={[0, LOBBY_HEIGHT - 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[LOBBY_RADIUS - 0.01, 0.018, 6, ROTUNDA_SEGMENTS]} />
        <meshBasicMaterial color="#D4AF37" />
      </mesh>

      <mesh position={[0, LOBBY_HEIGHT, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[0.9, LOBBY_RADIUS, ROTUNDA_SEGMENTS]} />
        <meshStandardMaterial color="#f2eee6" roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, LOBBY_HEIGHT - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[0.9, 0.035, 8, 36]} />
        <meshStandardMaterial color="#D4AF37" roughness={0.25} metalness={0.85} />
      </mesh>
      <mesh position={[0, LOBBY_HEIGHT + 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[0.9, 32]} />
        <meshBasicMaterial color="#fffbee" />
      </mesh>
      <pointLight position={[0, LOBBY_HEIGHT - 0.2, 0]} intensity={28} distance={9} decay={2} color="#fff8ea" />

      <RomanColumn angle={-Math.PI / 8} />
      <RomanColumn angle={Math.PI / 8} />
      <RomanColumn angle={-(Math.PI * 3) / 8} />
      <RomanColumn angle={(Math.PI * 3) / 8} />
      <RomanColumn angle={-Math.PI * 0.75} />
      <RomanColumn angle={Math.PI * 0.75} />
      <RomanColumn angle={Math.PI} />
    </group>
  );
}

// --- Mobile-Optimized Floating Inscription Plaque ---
function MobileOptimizedWelcomeText() {
  const ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.position.y = 2.4 + Math.sin(clock.getElapsedTime() * 0.8) * 0.015;
    }
  });

  return (
    <group ref={ref} position={[0, 2.4, -1.8]}>
      <mesh position={[0, 0, -0.01]} raycast={() => null}>
        <planeGeometry args={[1.65, 0.44]} />
        <meshStandardMaterial color="#f6f2e9" roughness={0.25} metalness={0.08} transparent opacity={0.92} />
      </mesh>
      <mesh position={[0, 0, 0.002]} raycast={() => null}>
        <planeGeometry args={[1.6, 0.39]} />
        <meshBasicMaterial color="#D4AF37" transparent opacity={0.3} />
      </mesh>

      <Text
        position={[0, 0.1, 0.01]}
        fontSize={0.11}
        font={KURDISH_FONT}
        color="#4A3B12"
        anchorX="center"
        anchorY="middle"
        textAlign="center"
        direction="rtl"
        maxWidth={1.55}
        raycast={() => null}
      >
        دەروازەی گەورەی پێشانگا
      </Text>
      <Text
        position={[0, -0.015, 0.01]}
        fontSize={0.075}
        font={KURDISH_FONT}
        color="#7A6832"
        anchorX="center"
        anchorY="middle"
        textAlign="center"
        direction="rtl"
        maxWidth={1.55}
        raycast={() => null}
      >
        پەیمانگەی هونەرە جوانەکانی چەمچەماڵ
      </Text>
      <Text
        position={[0, -0.11, 0.01]}
        fontSize={0.05}
        color="#9A8550"
        anchorX="center"
        anchorY="middle"
        raycast={() => null}
      >
        CHAMCHAMAL FINE ARTS ARCHIVE • GRAND LOBBY
      </Text>
    </group>
  );
}

// --- Direct Native Canvas Raycast Controller (Guarantees clicks/taps < 12px enter doors) ---
function LobbyCanvasDoorClickBridge({
  doorHitboxesRef,
  onEnterHall,
}: {
  doorHitboxesRef: React.MutableRefObject<Partial<Record<LobbyHallId, THREE.Mesh | null>>>;
  onEnterHall: (hall: LobbyHallId) => void;
}) {
  const { gl, camera } = useThree();
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const downPosRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = gl.domElement;
    if (!canvas) return;

    const onPointerDown = (e: PointerEvent) => {
      downPosRef.current = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const start = downPosRef.current;
      downPosRef.current = null;
      if (!start) return;

      const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      if (dist >= 12) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      const targets = Object.values(doorHitboxesRef.current).filter(
        (m): m is THREE.Mesh => Boolean(m)
      );
      if (targets.length === 0) return;

      camera.updateMatrixWorld();
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(targets, false);

      if (hits.length > 0) {
        const hall = hits[0].object.userData?.doorHall as LobbyHallId | undefined;
        if (hall) {
          onEnterHall(hall);
        }
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);

    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
    };
  }, [gl, camera, raycaster, ndc, doorHitboxesRef, onEnterHall]);

  return null;
}

// --- Main Compact Lobby Scene Component Export ---
interface LobbySceneProps {
  onNavigate: (scene: SceneType) => void;
  targetYaw: number;
  targetPitch: number;
  moveDirection?: number;
  moveVector?: { x: number; y: number };
  onProximityDoorChange?: (door: LobbyHallId | null) => void;
}

export function LobbyScene({
  onNavigate,
  targetYaw,
  targetPitch,
  moveDirection = 0,
  moveVector,
  onProximityDoorChange,
}: LobbySceneProps) {
  const doorHitboxesRef = useRef<Partial<Record<LobbyHallId, THREE.Mesh | null>>>({});
  const lastNavTimeRef = useRef<number>(0);

  const handleEnterHall = useMemo(
    () => (hall: LobbyHallId) => {
      const now = performance.now();
      if (now - lastNavTimeRef.current < 350) return;
      lastNavTimeRef.current = now;
      onNavigate(hall);
    },
    [onNavigate]
  );

  const registerHitbox = useMemo(
    () => (scene: LobbyHallId, mesh: THREE.Mesh | null) => {
      doorHitboxesRef.current[scene] = mesh;
    },
    []
  );

  return (
    <>
      <color attach="background" args={['#ece7df']} />
      <ambientLight intensity={1.4} color="#fffcf5" />
      <directionalLight position={[3.5, 6.5, 2.5]} intensity={2.2} color="#fffbf2" />
      <directionalLight position={[-3.5, 5.5, -2.5]} intensity={1.3} color="#f5f8ff" />
      <pointLight position={[0, 4.5, 0]} intensity={35} distance={12} decay={2} color="#fff6e0" />
      <hemisphereLight args={['#ffffff', '#e8dfd3', 1.2]} />

      <LobbyCanvasDoorClickBridge
        doorHitboxesRef={doorHitboxesRef}
        onEnterHall={handleEnterHall}
      />

      <LobbyFreeLookRig
        targetYaw={targetYaw}
        targetPitch={targetPitch}
        moveDirection={moveDirection}
        moveVector={moveVector}
        onProximityDoorChange={onProximityDoorChange}
      />

      <fog attach="fog" args={['#ece7df', 5, 14]} />
      <RomanRotundaArchitecture />
      <MobileOptimizedWelcomeText />

      {/* 1. Center Door: Painting Hall */}
      <DoorPortal
        angle={0}
        label="بەشی وێنەکێشان"
        subLabel="Painting Hall"
        accentColor="#D4AF37"
        scene="painting"
        onNavigate={handleEnterHall}
        registerHitbox={registerHitbox}
      />

      {/* 2. Left Door: Sculpture Hall */}
      <DoorPortal
        angle={-Math.PI / 4}
        label="بەشی پەیکەرسازی"
        subLabel="Sculpture Hall"
        accentColor="#B87333"
        scene="sculpture"
        onNavigate={handleEnterHall}
        registerHitbox={registerHitbox}
      />

      {/* 3. Right Door: Ceramics Hall */}
      <DoorPortal
        angle={Math.PI / 4}
        label="بەشی سیرامیک"
        subLabel="Ceramics Hall"
        accentColor="#C96E4B"
        scene="ceramics"
        onNavigate={handleEnterHall}
        registerHitbox={registerHitbox}
      />
    </>
  );
}
