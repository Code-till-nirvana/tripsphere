/* eslint-disable react/prop-types, react/no-unknown-property */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import AircraftMesh, { WebGLErrorBoundary } from './AircraftMesh';
import { useTheme } from '@/context/ThemeContext';

const PORTAL_DESTINATIONS = [
  {
    id: 'india',
    name: 'India',
    subtitle: 'Delhi • Jaipur',
    label: 'New Delhi, Delhi, India',
    city: 'New Delhi',
    country: 'India',
    lat: 28.6139,
    lng: 77.209,
    imageUrl: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&fm=webp&w=300&q=70',
    palette: ['#0f3d34', '#22b89f'],
    position: [0.0, 0.25, 0.95],
    rotation: [0.02, 0.0, 0.0],
    scale: 1.12,
    phase: 0.0,
    featured: true,
  },
  {
    id: 'japan',
    name: 'Japan',
    subtitle: 'Tokyo • Kyoto',
    label: 'Tokyo, Kanto, Japan',
    city: 'Tokyo',
    country: 'Japan',
    lat: 35.6762,
    lng: 139.6503,
    imageUrl: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&fm=webp&w=300&q=70',
    palette: ['#132742', '#38bdf8'],
    position: [-2.15, 0.68, -0.35],
    rotation: [0.04, 0.34, -0.04],
    scale: 0.9,
    phase: 1.2,
  },
  {
    id: 'france',
    name: 'France',
    subtitle: 'Paris • Nice',
    label: 'Paris, Île-de-France, France',
    city: 'Paris',
    country: 'France',
    lat: 48.8566,
    lng: 2.3522,
    imageUrl: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&fm=webp&w=300&q=70',
    palette: ['#1e1b4b', '#818cf8'],
    position: [2.15, 0.64, -0.3],
    rotation: [0.04, -0.34, 0.04],
    scale: 0.9,
    phase: 2.4,
  },
  {
    id: 'russia',
    name: 'Russia',
    subtitle: 'Moscow • St. Petersburg',
    label: 'Moscow, Russia',
    city: 'Moscow',
    country: 'Russia',
    lat: 55.7558,
    lng: 37.6173,
    imageUrl: 'https://images.unsplash.com/photo-1513326738677-b964603b136d?auto=format&fit=crop&fm=webp&w=300&q=70',
    palette: ['#15303f', '#2dd4bf'],
    position: [-1.45, -0.92, -0.95],
    rotation: [-0.04, 0.22, -0.02],
    scale: 0.78,
    phase: 3.6,
  },
  {
    id: 'switzerland',
    name: 'Switzerland',
    subtitle: 'Zermatt • Zurich',
    label: 'Zermatt, Valais, Switzerland',
    city: 'Zermatt',
    country: 'Switzerland',
    lat: 46.0207,
    lng: 7.7491,
    imageUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&fm=webp&w=300&q=70',
    palette: ['#10312b', '#34d399'],
    position: [1.48, -0.88, -0.92],
    rotation: [-0.04, -0.22, 0.02],
    scale: 0.78,
    phase: 4.8,
  },
];

function traceRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPortalCardCanvas(dest, loadedImg = null, existingCanvas = null) {
  const w = 240;
  const h = 310;
  const canvas = existingCanvas || document.createElement('canvas');
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Rounded clip path
  const r = 20;
  traceRoundedRect(ctx, 0, 0, w, h, r);
  ctx.clip();

  // Base gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, dest.palette[0]);
  bg.addColorStop(1, '#061311');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (loadedImg && (loadedImg.naturalWidth > 0 || loadedImg.width > 0)) {
    // Cover crop
    const srcW = loadedImg.naturalWidth || loadedImg.width;
    const srcH = loadedImg.naturalHeight || loadedImg.height;
    const imgRatio = srcW / srcH;
    const targetRatio = w / h;
    let dw = w;
    let dh = h;
    let dx = 0;
    let dy = 0;
    if (imgRatio > targetRatio) {
      dw = h * imgRatio;
      dx = (w - dw) / 2;
    } else {
      dh = w / imgRatio;
      dy = (h - dh) / 2;
    }
    ctx.drawImage(loadedImg, dx, dy, dw, dh);
  } else {
    // Rich editorial atmospheric fallback illustration while photo loads
    const orb = ctx.createRadialGradient(w * 0.5, h * 0.35, 12, w * 0.5, h * 0.35, 175);
    orb.addColorStop(0, dest.palette[1]);
    orb.addColorStop(1, 'rgba(6, 19, 17, 0)');
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  // Deep emerald bottom scrim for editorial typography
  const scrim = ctx.createLinearGradient(0, h * 0.36, 0, h);
  scrim.addColorStop(0, 'rgba(6, 20, 17, 0)');
  scrim.addColorStop(0.58, 'rgba(6, 20, 17, 0.72)');
  scrim.addColorStop(1, 'rgba(5, 16, 14, 0.96)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  // Destination title (serif editorial)
  ctx.fillStyle = '#f8faf9';
  ctx.font = '700 26px "Playfair Display", Georgia, serif';
  ctx.fillText(dest.name, 16, h - 42);

  // Subtitle
  ctx.fillStyle = '#a7d7cd';
  ctx.font = '500 12px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(dest.subtitle, 16, h - 21);

  // Crisp luminous border frame
  ctx.strokeStyle = dest.featured ? 'rgba(45, 212, 191, 0.65)' : 'rgba(122, 228, 209, 0.32)';
  ctx.lineWidth = 2;
  traceRoundedRect(ctx, 1, 1, w - 2, h - 2, r);
  ctx.stroke();
  ctx.restore();

  return canvas;
}

function DestinationPortalCard({ dest, index = 0, isActive, onHoverChange, onSelect, motionEnabled }) {
  const groupRef = useRef();
  const matRef = useRef();
  const hoveredRef = useRef(false);
  const { invalidate } = useThree();

  useEffect(() => {
    let mounted = true;
    let rafId = null;
    let loadedBitmap = null;
    const mat = matRef.current;

    const canvas = drawPortalCardCanvas(dest, null);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 1;

    if (mat) {
      mat.map = tex;
      mat.needsUpdate = true;
      invalidate();
    }

    const redrawCard = () => {
      if (!mounted) return;
      drawPortalCardCanvas(dest, loadedBitmap, canvas);
      tex.needsUpdate = true;
      invalidate();
    };

    const waitForFonts = document.fonts?.ready
      ? Promise.race([document.fonts.ready, new Promise((r) => window.setTimeout(r, 450))])
      : Promise.resolve();

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = async () => {
      if (!mounted) return;
      try {
        loadedBitmap = typeof window.createImageBitmap === 'function' ? await window.createImageBitmap(img) : img;
      } catch {
        loadedBitmap = img;
      }
      if (!mounted) return;
      await waitForFonts;
      if (!mounted) return;
      rafId = window.requestAnimationFrame(redrawCard);
    };
    img.onerror = () => {
      loadedBitmap = null;
      waitForFonts.then(() => {
        if (!mounted) return;
        rafId = window.requestAnimationFrame(redrawCard);
      });
    };
    img.src = dest.imageUrl;

    return () => {
      mounted = false;
      img.onload = null;
      img.onerror = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (loadedBitmap && typeof loadedBitmap.close === 'function') loadedBitmap.close();
      if (mat && mat.map === tex) {
        mat.map = null;
      }
      tex.dispose();
    };
  }, [dest, index, invalidate]);

  useFrame((state, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const active = hoveredRef.current || isActive;
    const t = state.clock.elapsedTime;
    const targetScale = (active ? 1.12 : 1.0) * dest.scale;
    const bob = motionEnabled ? Math.sin(t * 1.15 + dest.phase) * 0.08 : 0;
    const sway = motionEnabled ? Math.cos(t * 0.75 + dest.phase) * 0.04 : 0;
    const targetZ = dest.position[2] + (active ? 0.32 : 0);

    const kPos = 1 - Math.exp(-dt * 6);
    g.position.x = THREE.MathUtils.lerp(g.position.x, dest.position[0], kPos);
    g.position.y = THREE.MathUtils.lerp(g.position.y, dest.position[1] + bob, kPos);
    g.position.z = THREE.MathUtils.lerp(g.position.z, targetZ, kPos);

    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, dest.rotation[1] + sway, 1 - Math.exp(-dt * 5));
    const s = THREE.MathUtils.lerp(g.scale.x, targetScale, 1 - Math.exp(-dt * 8));
    g.scale.set(s, s, s);
  });

  return (
    <group
      ref={groupRef}
      position={dest.position}
      rotation={dest.rotation}
      scale={dest.scale}
      onPointerOver={(e) => {
        e.stopPropagation();
        hoveredRef.current = true;
        onHoverChange?.(true);
        invalidate();
      }}
      onPointerOut={() => {
        hoveredRef.current = false;
        onHoverChange?.(false);
        invalidate();
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(dest);
      }}
    >
      {/* Back emerald glow halo */}
      <mesh position={[0, 0, -0.04]}>
        <planeGeometry args={[1.38, 1.76]} />
        <meshBasicMaterial
          color={isActive ? '#2dd4bf' : '#14b8a6'}
          transparent
          opacity={isActive ? 0.22 : 0.09}
        />
      </mesh>

      {/* Main textured portal card */}
      <mesh>
        <planeGeometry args={[1.24, 1.6]} />
        <meshBasicMaterial ref={matRef} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

function LocationPinMarker({ position, phase = 0, color = '#2dd4bf', motionEnabled }) {
  const pulseRef = useRef();

  useFrame((state) => {
    if (!pulseRef.current || !motionEnabled) return;
    const t = (state.clock.elapsedTime * 0.9 + phase) % 1;
    const scale = 1 + t * 1.9;
    pulseRef.current.scale.set(scale, scale, 1);
    pulseRef.current.material.opacity = (1 - t) * 0.72;
  });

  return (
    <group position={position}>
      {/* Pin stem & head */}
      <mesh position={[0, 0.14, 0]}>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={[0, 0.04, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.045, 0.12, 10]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {/* Base expanding pulse ring */}
      <mesh ref={pulseRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <ringGeometry args={[0.08, 0.12, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.65} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function PortalSparkles({ motionEnabled }) {
  const pointsRef = useRef();
  const geometry = useMemo(() => {
    const count = 26;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const s1 = Math.sin((i + 1) * 12.9898) * 43758.5453;
      const s2 = Math.sin((i + 1) * 78.233) * 19341.123;
      const s3 = Math.sin((i + 1) * 39.425) * 28411.981;
      positions[i * 3] = ((s1 - Math.floor(s1)) - 0.5) * 6.5;
      positions[i * 3 + 1] = ((s2 - Math.floor(s2)) - 0.5) * 4.2;
      positions[i * 3 + 2] = ((s3 - Math.floor(s3)) - 0.5) * 3.2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((_, delta) => {
    if (pointsRef.current && motionEnabled) {
      pointsRef.current.rotation.y += delta * 0.045;
    }
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial color="#7ae4d1" size={0.055} transparent opacity={0.48} sizeAttenuation depthWrite={false} />
    </points>
  );
}

function PortalFirstFrameNotifier({ onReady }) {
  const notifiedRef = useRef(false);
  useFrame(() => {
    if (!notifiedRef.current) {
      notifiedRef.current = true;
      onReady?.();
    }
  });
  return null;
}

const ORBIT_SAMPLE_COUNT = 96;

function PortalRig({ destinations, activeId, onHoverChange, onSelect, motionEnabled }) {
  const rigRef = useRef();
  const planeRef = useRef();
  const lightPulseRef = useRef();

  // Tilted elliptical orbit curve inspired by the TripSphere portal light ring
  const orbitCurve = useMemo(() => {
    const pts = [];
    const segments = 56;
    for (let i = 0; i < segments; i += 1) {
      const a = (i / segments) * Math.PI * 2;
      const x = Math.cos(a) * 3.15;
      const z = Math.sin(a) * 1.68;
      const y = Math.sin(a - 0.5) * 0.42 - 0.15;
      pts.push(new THREE.Vector3(x, y, z));
    }
    return new THREE.CatmullRomCurve3(pts, true);
  }, []);

  // Precomputed LUT avoids arc-length binary searches 3x per animation frame
  const orbitLut = useMemo(() => {
    const data = new Float32Array(ORBIT_SAMPLE_COUNT * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < ORBIT_SAMPLE_COUNT; i += 1) {
      orbitCurve.getPointAt(i / ORBIT_SAMPLE_COUNT, v);
      data[i * 3] = v.x;
      data[i * 3 + 1] = v.y;
      data[i * 3 + 2] = v.z;
    }
    return data;
  }, [orbitCurve]);

  const sampleOrbit = (u, out) => {
    const wrapped = ((u % 1) + 1) % 1;
    const fIdx = wrapped * ORBIT_SAMPLE_COUNT;
    const i0 = Math.floor(fIdx) % ORBIT_SAMPLE_COUNT;
    const i1 = (i0 + 1) % ORBIT_SAMPLE_COUNT;
    const frac = fIdx - Math.floor(fIdx);
    const b0 = i0 * 3;
    const b1 = i1 * 3;
    out.set(
      orbitLut[b0] + (orbitLut[b1] - orbitLut[b0]) * frac,
      orbitLut[b0 + 1] + (orbitLut[b1 + 1] - orbitLut[b0 + 1]) * frac,
      orbitLut[b0 + 2] + (orbitLut[b1 + 2] - orbitLut[b0 + 2]) * frac,
    );
  };

  const ringGeometry = useMemo(() => {
    const geo = new THREE.TubeGeometry(orbitCurve, 72, 0.022, 8, true);
    // Vertex color gradient: luminous turquoise around left/front -> soft violet flare on right
    const pos = geo.attributes.position;
    const colors = [];
    const cTeal = new THREE.Color('#22d3ee');
    const cEmerald = new THREE.Color('#2dd4bf');
    const cViolet = new THREE.Color('#8b5cf6');
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const angle = Math.atan2(z, x);
      const factor = (Math.sin(angle - 0.35) + 1) * 0.5;
      if (factor < 0.6) {
        tmp.copy(cEmerald).lerp(cTeal, factor / 0.6);
      } else {
        tmp.copy(cTeal).lerp(cViolet, (factor - 0.6) / 0.4);
      }
      colors.push(tmp.r, tmp.g, tmp.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return geo;
  }, [orbitCurve]);

  const outerGlowGeometry = useMemo(
    () => new THREE.TubeGeometry(orbitCurve, 72, 0.068, 8, true),
    [orbitCurve],
  );

  useEffect(() => {
    return () => {
      ringGeometry.dispose();
      outerGlowGeometry.dispose();
    };
  }, [ringGeometry, outerGlowGeometry]);

  const basisMatrix = useMemo(() => new THREE.Matrix4(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const fwdVec = useMemo(() => new THREE.Vector3(), []);
  const rightVec = useMemo(() => new THREE.Vector3(), []);
  const orthoUp = useMemo(() => new THREE.Vector3(), []);
  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpNext = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    // Pointer parallax
    if (rigRef.current) {
      const px = motionEnabled ? state.pointer.x * 0.14 : 0;
      const py = motionEnabled ? state.pointer.y * 0.09 : 0;
      const k = 1 - Math.exp(-dt * 4);
      rigRef.current.rotation.y = THREE.MathUtils.lerp(rigRef.current.rotation.y, px, k);
      rigRef.current.rotation.x = THREE.MathUtils.lerp(rigRef.current.rotation.x, -py + 0.08, k);
    }

    const elapsed = motionEnabled ? state.clock.elapsedTime : 2.2;

    // Luminous orb tracing outer ring via O(1) LUT
    if (lightPulseRef.current) {
      sampleOrbit(elapsed * 0.08, lightPulseRef.current.position);
    }

    // Orbiting 3D Passenger Aircraft
    if (planeRef.current) {
      const u = elapsed * 0.065 + 0.48;
      sampleOrbit(u, tmpPos);
      sampleOrbit(u + 0.015, tmpNext);

      planeRef.current.position.copy(tmpPos);
      planeRef.current.position.y += 0.14;

      fwdVec.subVectors(tmpNext, tmpPos).normalize();
      rightVec.crossVectors(upVec, fwdVec).normalize();
      orthoUp.crossVectors(fwdVec, rightVec).normalize();

      basisMatrix.makeBasis(rightVec, orthoUp, fwdVec);
      planeRef.current.quaternion.setFromRotationMatrix(basisMatrix);
      planeRef.current.rotateZ(0.22); // Gentle bank inward into ellipse turn
    }
  });

  return (
    <group ref={rigRef}>
      {/* Main glowing turquoise -> violet orbital ellipse */}
      <mesh geometry={ringGeometry}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>

      {/* Soft translucent bloom sheath */}
      <mesh geometry={outerGlowGeometry}>
        <meshBasicMaterial color="#2dd4bf" transparent opacity={0.14} depthWrite={false} />
      </mesh>

      {/* Sweeping light pulse node */}
      <mesh ref={lightPulseRef}>
        <sphereGeometry args={[0.085, 12, 12]} />
        <meshBasicMaterial color="#a78bfa" />
      </mesh>

      {/* Floating 3D Destination Cards emerging from depth */}
      {destinations.map((dest, index) => (
        <DestinationPortalCard
          key={dest.id}
          dest={dest}
          index={index}
          isActive={activeId === dest.id}
          onHoverChange={onHoverChange}
          onSelect={onSelect}
          motionEnabled={motionEnabled}
        />
      ))}

      {/* Accent 3D location pins */}
      <LocationPinMarker position={[-2.95, -0.05, 0.35]} phase={0.0} color="#2dd4bf" motionEnabled={motionEnabled} />
      <LocationPinMarker position={[2.85, 0.08, -0.55]} phase={0.45} color="#38bdf8" motionEnabled={motionEnabled} />

      {/* Live 3D Passenger Aircraft */}
      <group ref={planeRef}>
        <AircraftMesh scale={0.34} accentColor="#2dd4bf" lightweight />
      </group>

      {/* Lightweight ambient particle field */}
      {motionEnabled && <PortalSparkles motionEnabled={motionEnabled} />}
    </group>
  );
}

function PortalCameraSync({ isMobile }) {
  const { camera, invalidate } = useThree();
  useEffect(() => {
    camera.position.z = isMobile ? 6.9 : 5.7;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate, isMobile]);
  return null;
}

function PortalFallbackBridge({ onReady }) {
  useEffect(() => {
    onReady?.();
  }, [onReady]);
  return null;
}

export default function HeroDestinationPortal({ onSelectDestination, onReady }) {
  const { motionEnabled } = useTheme();
  const stageRef = useRef(null);
  const cleanupContextRef = useRef(null);
  const [inView, setInView] = useState(true);
  const [selectedId, setSelectedId] = useState('india');
  const [isMobile, setIsMobile] = useState(false);

  const handleHoverChange = (isHovered) => {
    if (stageRef.current) {
      stageRef.current.style.cursor = isHovered ? 'pointer' : 'default';
    }
  };

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: '120px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const syncViewport = () => setIsMobile(window.innerWidth < 680);
    syncViewport();
    window.addEventListener('resize', syncViewport, { passive: true });
    return () => {
      window.removeEventListener('resize', syncViewport);
      cleanupContextRef.current?.();
    };
  }, []);

  const displayedDestinations = useMemo(
    () => (isMobile ? PORTAL_DESTINATIONS.slice(0, 3) : PORTAL_DESTINATIONS),
    [isMobile],
  );

  const handleSelect = (dest) => {
    setSelectedId(dest.id);
    if (onSelectDestination) {
      onSelectDestination(dest);
    }
  };

  return (
    <div
      ref={stageRef}
      className="ts-portal-stage ts-portal-floating"
      style={{ cursor: 'default' }}
      aria-label="Interactive 3D Destination Portal"
    >
      <div className="ts-portal-canvas-wrap">
        <WebGLErrorBoundary
          fallback={
            <div className="ts-portal-fallback">
              <PortalFallbackBridge onReady={onReady} />
              <div className="ts-portal-fallback-card">
                <img src={PORTAL_DESTINATIONS[0].imageUrl} alt="India destination preview" />
                <div>
                  <strong>India • Global Atlas Portal</strong>
                  <span>Click Start planning to build your route.</span>
                </div>
              </div>
            </div>
          }
        >
          <Canvas
            dpr={isMobile ? [1, 1.15] : [1, 1.25]}
            frameloop={inView && motionEnabled ? 'always' : 'demand'}
            style={{ width: '100%', height: '100%', display: 'block', background: 'transparent' }}
            camera={{ position: [0, 0.25, isMobile ? 6.9 : 5.7], fov: 44 }}
            gl={{ alpha: true, antialias: true, powerPreference: 'high-performance', stencil: false }}
            onCreated={({ gl }) => {
              const canvas = gl.domElement;
              const onContextLost = (e) => e.preventDefault();
              canvas.addEventListener('webglcontextlost', onContextLost);
              cleanupContextRef.current?.();
              cleanupContextRef.current = () => canvas.removeEventListener('webglcontextlost', onContextLost);
            }}
          >
            <PortalCameraSync isMobile={isMobile} />
            <ambientLight intensity={1.35} />
            <directionalLight position={[4, 6, 5]} intensity={1.6} color="#d8fff7" />

            <PortalRig
              destinations={displayedDestinations}
              activeId={selectedId}
              onHoverChange={handleHoverChange}
              onSelect={handleSelect}
              motionEnabled={motionEnabled}
            />
            <PortalFirstFrameNotifier onReady={onReady} />
          </Canvas>
        </WebGLErrorBoundary>
      </div>
    </div>
  );
}
