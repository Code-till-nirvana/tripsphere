/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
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
    imageUrl: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=700&q=80',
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
    imageUrl: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=700&q=80',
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
    imageUrl: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=700&q=80',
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
    imageUrl: 'https://images.unsplash.com/photo-1513326738677-b964603b136d?auto=format&fit=crop&w=700&q=80',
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
    imageUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=700&q=80',
    palette: ['#10312b', '#34d399'],
    position: [1.48, -0.88, -0.92],
    rotation: [-0.04, -0.22, 0.02],
    scale: 0.78,
    phase: 4.8,
  },
];

function drawPortalCardCanvas(dest, loadedImg = null) {
  const w = 512;
  const h = 660;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Rounded clip path
  const r = 42;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(w - r, 0);
  ctx.quadraticCurveTo(w, 0, w, r);
  ctx.lineTo(w, h - r);
  ctx.quadraticCurveTo(w, h, w - r, h);
  ctx.lineTo(r, h);
  ctx.quadraticCurveTo(0, h, 0, h - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  ctx.clip();

  // Base gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, dest.palette[0]);
  bg.addColorStop(1, '#061311');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (loadedImg && loadedImg.naturalWidth > 0) {
    // Cover crop
    const imgRatio = loadedImg.naturalWidth / loadedImg.naturalHeight;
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
    const orb = ctx.createRadialGradient(w * 0.5, h * 0.35, 16, w * 0.5, h * 0.35, 220);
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

  // Subtle top pill
  ctx.fillStyle = 'rgba(7, 23, 19, 0.72)';
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(30, 28, 178, 42, 21);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#7ae4d1';
  ctx.font = '600 18px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText('ATLAS PORTAL', 48, 55);

  // Destination title (serif editorial)
  ctx.fillStyle = '#f8faf9';
  ctx.font = '700 54px "Playfair Display", Georgia, serif';
  ctx.fillText(dest.name, 32, h - 88);

  // Subtitle
  ctx.fillStyle = '#a7d7cd';
  ctx.font = '500 24px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(dest.subtitle, 32, h - 46);

  // Crisp luminous border frame
  ctx.strokeStyle = dest.featured ? 'rgba(45, 212, 191, 0.65)' : 'rgba(122, 228, 209, 0.32)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(2, 2, w - 4, h - 4, r);
  ctx.stroke();

  return canvas;
}

function DestinationPortalCard({ dest, isActive, onHover, onSelect, motionEnabled }) {
  const groupRef = useRef();
  const [hovered, setHovered] = useState(false);

  const texture = useMemo(() => {
    const canvas = drawPortalCardCanvas(dest, null);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [dest]);

  useEffect(() => {
    let mounted = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!mounted) return;
      const updated = drawPortalCardCanvas(dest, img);
      texture.image = updated;
      texture.needsUpdate = true;
    };
    img.src = dest.imageUrl;

    return () => {
      mounted = false;
      texture.dispose();
    };
  }, [dest, texture]);

  useFrame((state, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const targetScale = (hovered || isActive ? 1.12 : 1.0) * dest.scale;
    const bob = motionEnabled ? Math.sin(t * 1.15 + dest.phase) * 0.08 : 0;
    const sway = motionEnabled ? Math.cos(t * 0.75 + dest.phase) * 0.04 : 0;
    const targetZ = dest.position[2] + (hovered || isActive ? 0.32 : 0);

    g.position.x = THREE.MathUtils.lerp(g.position.x, dest.position[0], 1 - Math.exp(-delta * 6));
    g.position.y = THREE.MathUtils.lerp(g.position.y, dest.position[1] + bob, 1 - Math.exp(-delta * 6));
    g.position.z = THREE.MathUtils.lerp(g.position.z, targetZ, 1 - Math.exp(-delta * 6));

    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, dest.rotation[1] + sway, 1 - Math.exp(-delta * 5));
    const s = THREE.MathUtils.lerp(g.scale.x, targetScale, 1 - Math.exp(-delta * 8));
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
        setHovered(true);
        onHover(dest);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        onHover(null);
        document.body.style.cursor = 'auto';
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
          color={hovered || isActive ? '#2dd4bf' : '#14b8a6'}
          transparent
          opacity={hovered || isActive ? 0.22 : 0.09}
        />
      </mesh>

      {/* Main textured portal card */}
      <mesh>
        <planeGeometry args={[1.24, 1.6]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} />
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
        <sphereGeometry args={[0.07, 14, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.85} />
      </mesh>
      <mesh position={[0, 0.04, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.045, 0.12, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6} />
      </mesh>
      {/* Base expanding pulse ring */}
      <mesh ref={pulseRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <ringGeometry args={[0.08, 0.12, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.65} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function PortalRig({ destinations, activeId, onHover, onSelect, motionEnabled }) {
  const rigRef = useRef();
  const planeRef = useRef();
  const lightPulseRef = useRef();

  // Tilted elliptical orbit curve inspired by the TripSphere portal light ring
  const orbitCurve = useMemo(() => {
    const pts = [];
    const segments = 64;
    for (let i = 0; i < segments; i += 1) {
      const a = (i / segments) * Math.PI * 2;
      const x = Math.cos(a) * 3.15;
      const z = Math.sin(a) * 1.68;
      const y = Math.sin(a - 0.5) * 0.42 - 0.15;
      pts.push(new THREE.Vector3(x, y, z));
    }
    return new THREE.CatmullRomCurve3(pts, true);
  }, []);

  const ringGeometry = useMemo(() => {
    const geo = new THREE.TubeGeometry(orbitCurve, 128, 0.022, 12, true);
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
    () => new THREE.TubeGeometry(orbitCurve, 128, 0.068, 12, true),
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
    // Pointer parallax
    if (rigRef.current) {
      const px = motionEnabled ? state.pointer.x * 0.14 : 0;
      const py = motionEnabled ? state.pointer.y * 0.09 : 0;
      rigRef.current.rotation.y = THREE.MathUtils.lerp(rigRef.current.rotation.y, px, 1 - Math.exp(-delta * 4));
      rigRef.current.rotation.x = THREE.MathUtils.lerp(rigRef.current.rotation.x, -py + 0.08, 1 - Math.exp(-delta * 4));
    }

    const elapsed = motionEnabled ? state.clock.elapsedTime : 2.2;

    // Luminous orb tracing outer ring
    if (lightPulseRef.current) {
      const u = (elapsed * 0.08) % 1;
      orbitCurve.getPointAt(u, lightPulseRef.current.position);
    }

    // Orbiting 3D Passenger Aircraft
    if (planeRef.current) {
      const u = (elapsed * 0.065 + 0.48) % 1;
      orbitCurve.getPointAt(u, tmpPos);
      orbitCurve.getPointAt((u + 0.015) % 1, tmpNext);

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
      {/* Deep portal center core aura */}
      <mesh position={[0, -0.1, -1.6]}>
        <circleGeometry args={[2.5, 48]} />
        <meshBasicMaterial color="#0b463d" transparent opacity={0.28} />
      </mesh>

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
        <sphereGeometry args={[0.085, 16, 16]} />
        <meshBasicMaterial color="#a78bfa" />
      </mesh>

      {/* Floating 3D Destination Cards emerging from depth */}
      {destinations.map((dest) => (
        <DestinationPortalCard
          key={dest.id}
          dest={dest}
          isActive={activeId === dest.id}
          onHover={onHover}
          onSelect={onSelect}
          motionEnabled={motionEnabled}
        />
      ))}

      {/* Accent 3D location pins */}
      <LocationPinMarker position={[-2.95, -0.05, 0.35]} phase={0.0} color="#2dd4bf" motionEnabled={motionEnabled} />
      <LocationPinMarker position={[2.85, 0.08, -0.55]} phase={0.45} color="#38bdf8" motionEnabled={motionEnabled} />

      {/* Live 3D Passenger Aircraft */}
      <group ref={planeRef}>
        <AircraftMesh scale={0.34} accentColor="#2dd4bf" />
      </group>

      {/* Subtle controlled ambient sparkles */}
      {motionEnabled && (
        <Sparkles
          count={26}
          scale={[6.5, 4.2, 3.2]}
          size={1.6}
          speed={0.22}
          opacity={0.45}
          color="#7ae4d1"
        />
      )}
    </group>
  );
}

export default function HeroDestinationPortal({ onSelectDestination }) {
  const { motionEnabled } = useTheme();
  const [hoveredDest, setHoveredDest] = useState(null);
  const [selectedId, setSelectedId] = useState('india');
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 680 : false,
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 680);
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      document.body.style.cursor = 'auto';
    };
  }, []);

  const displayedDestinations = useMemo(
    () => (isMobile ? PORTAL_DESTINATIONS.slice(0, 3) : PORTAL_DESTINATIONS),
    [isMobile],
  );

  const activeDest =
    hoveredDest || PORTAL_DESTINATIONS.find((d) => d.id === selectedId) || PORTAL_DESTINATIONS[0];

  const handleSelect = (dest) => {
    setSelectedId(dest.id);
    if (onSelectDestination) {
      onSelectDestination(dest);
    }
  };

  return (
    <div className="ts-portal-stage" aria-label="Interactive 3D Destination Portal">
      <div className="ts-portal-canvas-wrap">
        <WebGLErrorBoundary
          fallback={
            <div className="ts-portal-fallback">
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
            dpr={[1, 1.75]}
            style={{ width: '100%', height: '100%', display: 'block' }}
            camera={{ position: [0, 0.25, isMobile ? 6.9 : 5.7], fov: 44 }}
            gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
          >
            <ambientLight intensity={1.1} />
            <directionalLight position={[4, 6, 5]} intensity={1.8} color="#d8fff7" />
            <pointLight position={[-4, -2, 3]} intensity={1.1} color="#2dd4bf" />
            <pointLight position={[3.5, -1.5, 2]} intensity={0.9} color="#818cf8" />

            <PortalRig
              destinations={displayedDestinations}
              activeId={activeDest?.id}
              onHover={setHoveredDest}
              onSelect={handleSelect}
              motionEnabled={motionEnabled}
            />
          </Canvas>
        </WebGLErrorBoundary>
      </div>

      {/* Bottom minimalist portal HUD bar */}
      <div className="ts-portal-hud">
        <div className="ts-portal-hud-info">
          <span className="ts-portal-dot" aria-hidden="true" />
          <strong>{activeDest.name}</strong>
          <span className="ts-portal-sep">·</span>
          <span>{activeDest.subtitle}</span>
        </div>
        <button
          type="button"
          className="ts-portal-cta"
          onClick={() => handleSelect(activeDest)}
        >
          Plan {activeDest.city}
        </button>
      </div>
    </div>
  );
}
