/* eslint-disable react/prop-types, react/no-unknown-property */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { ArrowLeftRight, Compass, PlaneTakeoff, RotateCcw, Sparkles } from 'lucide-react';
import AircraftMesh, { WebGLErrorBoundary } from './AircraftMesh';
import {
  GLOBE_RADIUS,
  buildCountryBorderGeometry,
  buildFlightTrajectory,
  createEarthSatelliteTexture,
  createEarthSpecularTexture,
  findCountryAtLatLng,
  getWorldCountries,
  greatCircleKm,
  latLngToVec3,
} from './earthGeoUtils';
import { assessCorridorFeasibility } from '@/service/CorridorFeasibility';
import { useTheme } from '@/context/ThemeContext';

function formatFlightDuration(km) {
  if (!km || km <= 0) return '—';
  const totalMins = Math.round((km / 830 + 0.55) * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `~ ${h}h ${String(m).padStart(2, '0')}m`;
}

function buildGraticuleGeometry(radius = GLOBE_RADIUS * 1.002) {
  const positions = [];
  const step = 15;
  for (let lat = -75; lat <= 75; lat += step) {
    for (let lng = -180; lng < 180; lng += 6) {
      const p1 = latLngToVec3(lat, lng, radius);
      const p2 = latLngToVec3(lat, lng + 6, radius);
      positions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    }
  }
  for (let lng = -180; lng < 180; lng += step) {
    for (let lat = -84; lat < 84; lat += 6) {
      const p1 = latLngToVec3(lat, lng, radius);
      const p2 = latLngToVec3(lat + 6, lng, radius);
      positions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

function AtmosphereHalo({ radius = GLOBE_RADIUS, isDark }) {
  const shaderMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          glowColor: { value: new THREE.Color(isDark ? '#22d3ee' : '#0b7a69') },
        },
        vertexShader: `
          varying vec3 vNormal;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 glowColor;
          varying vec3 vNormal;
          void main() {
            float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
            gl_FragColor = vec4(glowColor, clamp(intensity * 0.45, 0.0, 0.42));
          }
        `,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    [isDark],
  );

  useEffect(() => () => shaderMat.dispose(), [shaderMat]);

  return (
    <mesh material={shaderMat} scale={1.07}>
      <sphereGeometry args={[radius, 48, 48]} />
    </mesh>
  );
}

function BeaconPin({ country, color, label, variant = 'origin', motionEnabled }) {
  const pos = useMemo(
    () => latLngToVec3(country.lat, country.lng, GLOBE_RADIUS * 1.008),
    [country.lat, country.lng],
  );
  const pulseRef = useRef();

  const orientationQuat = useMemo(() => {
    const up = pos.clone().normalize();
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    return q;
  }, [pos]);

  useFrame((state) => {
    if (!pulseRef.current || !motionEnabled) return;
    const t = (state.clock.elapsedTime * 0.85 + (variant === 'destination' ? 0.5 : 0)) % 1;
    const s = 1 + t * 2.2;
    pulseRef.current.scale.set(s, s, 1);
    pulseRef.current.material.opacity = (1 - t) * 0.85;
  });

  return (
    <group position={pos} quaternion={orientationQuat}>
      <mesh position={[0, 0.06, 0]}>
        <sphereGeometry args={[0.042, 14, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.1} />
      </mesh>
      <mesh ref={pulseRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[0.045, 0.072, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.8} side={THREE.DoubleSide} />
      </mesh>

      <Html position={[0, 0.16, 0]} center zIndexRange={[10, 0]}>
        <div className={`ts-globe-pin-label is-${variant}`}>
          <span className="ts-globe-pin-dot" style={{ background: color }} />
          <span>{label}</span>
        </div>
      </Html>
    </group>
  );
}

function FlightAnimationRig({
  origin,
  destination,
  flightRunKey,
  onPhaseChange,
  motionEnabled,
  isDark,
}) {
  const planeRef = useRef();
  const progressRef = useRef(0);
  const lastPhaseRef = useRef('');
  const TRAIL_SEGMENTS = 120;

  const curve = useMemo(() => {
    if (!origin || !destination) return null;
    return buildFlightTrajectory(origin, destination, GLOBE_RADIUS, TRAIL_SEGMENTS);
  }, [origin, destination]);

  const { progressiveGeo, guideGeo } = useMemo(() => {
    if (!curve) return { progressiveGeo: null, guideGeo: null };
    const pts = curve.getPoints(TRAIL_SEGMENTS);
    const pGeo = new THREE.BufferGeometry().setFromPoints(pts);
    pGeo.setDrawRange(0, 2);
    const gGeo = new THREE.BufferGeometry().setFromPoints(pts);
    return { progressiveGeo: pGeo, guideGeo: gGeo };
  }, [curve]);

  useEffect(() => {
    return () => {
      progressiveGeo?.dispose();
      guideGeo?.dispose();
    };
  }, [progressiveGeo, guideGeo]);

  useEffect(() => {
    progressRef.current = motionEnabled ? 0 : 0.62;
    lastPhaseRef.current = '';
    if (progressiveGeo) {
      progressiveGeo.setDrawRange(0, motionEnabled ? 2 : Math.floor(TRAIL_SEGMENTS * 0.62));
    }
  }, [curve, flightRunKey, progressiveGeo, motionEnabled]);

  const basisMatrix = useMemo(() => new THREE.Matrix4(), []);
  const fwdVec = useMemo(() => new THREE.Vector3(), []);
  const rightVec = useMemo(() => new THREE.Vector3(), []);
  const orthoUp = useMemo(() => new THREE.Vector3(), []);
  const radialUp = useMemo(() => new THREE.Vector3(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const nextPos = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    if (!curve || !planeRef.current) return;

    if (motionEnabled) {
      if (progressRef.current < 1) {
        progressRef.current = Math.min(1, progressRef.current + delta / 7.2);
      }
    } else {
      progressRef.current = 0.58;
    }

    const u = progressRef.current;

    let phase = 'En route';
    if (u < 0.14) phase = 'Taking off';
    else if (u < 0.86) phase = 'Cruising';
    else if (u < 0.995) phase = 'Landing';
    else phase = 'Arrived';

    if (phase !== lastPhaseRef.current) {
      lastPhaseRef.current = phase;
      onPhaseChange(phase);
    }

    if (progressiveGeo) {
      const drawCount = Math.max(2, Math.floor(u * TRAIL_SEGMENTS) + 1);
      progressiveGeo.setDrawRange(0, drawCount);
    }

    curve.getPointAt(u, pos);
    const aheadU = Math.min(1, u + 0.014);
    const behindU = Math.max(0, u - 0.014);
    if (u < 0.985) {
      curve.getPointAt(aheadU, nextPos);
      fwdVec.subVectors(nextPos, pos).normalize();
    } else {
      curve.getPointAt(behindU, nextPos);
      fwdVec.subVectors(pos, nextPos).normalize();
    }

    radialUp.copy(pos).normalize();
    rightVec.crossVectors(radialUp, fwdVec);
    if (rightVec.lengthSq() < 1e-6) {
      rightVec.set(1, 0, 0);
    } else {
      rightVec.normalize();
    }
    orthoUp.crossVectors(fwdVec, rightVec).normalize();

    basisMatrix.makeBasis(rightVec, orthoUp, fwdVec);
    planeRef.current.position.copy(pos);
    planeRef.current.quaternion.setFromRotationMatrix(basisMatrix);

    if (u < 0.14) {
      const climbAngle = (1 - u / 0.14) * 0.28;
      planeRef.current.rotateX(-climbAngle);
    } else if (u > 0.86 && u < 0.995) {
      const landT = (u - 0.86) / 0.135;
      const descentPitch = (1 - landT) * 0.14;
      planeRef.current.rotateX(descentPitch);
    }

    const edgeScale =
      u < 0.08 ? 0.65 + (u / 0.08) * 0.35 : u > 0.94 ? 0.72 + ((1 - u) / 0.06) * 0.28 : 1;
    planeRef.current.scale.setScalar(edgeScale);
  });

  if (!curve) return null;

  return (
    <group>
      <line geometry={guideGeo}>
        <lineBasicMaterial color={isDark ? '#38bdf8' : '#0b7a69'} transparent opacity={0.28} />
      </line>

      <line geometry={progressiveGeo}>
        <lineBasicMaterial color={isDark ? '#2dd4bf' : '#0b7a69'} transparent opacity={0.96} />
      </line>

      <group ref={planeRef}>
        <AircraftMesh scale={0.14} accentColor={isDark ? '#2dd4bf' : '#0b7a69'} />
      </group>
    </group>
  );
}

function EarthScene({
  countries,
  origin,
  destination,
  hoveredCountry,
  onHoverCountry,
  onSelectCountry,
  flightRunKey,
  onPhaseChange,
  motionEnabled,
  isDark,
}) {
  const { camera } = useThree();
  const controlsRef = useRef();
  const draggingRef = useRef(false);
  const focusingRef = useRef(false);
  const targetCamDirRef = useRef(null);
  const hoverCoordRef = useRef(null);
  const lastMoveAtRef = useRef(0);

  const satelliteTex = useMemo(() => createEarthSatelliteTexture(countries), [countries]);
  const specTex = useMemo(() => createEarthSpecularTexture(countries), [countries]);
  const allBordersGeo = useMemo(
    () => buildCountryBorderGeometry(countries, GLOBE_RADIUS * 1.004),
    [countries],
  );
  const graticuleGeo = useMemo(() => buildGraticuleGeometry(GLOBE_RADIUS * 1.002), []);

  const originBorderGeo = useMemo(
    () => (origin ? buildCountryBorderGeometry([origin], GLOBE_RADIUS * 1.009) : null),
    [origin],
  );
  const destBorderGeo = useMemo(
    () => (destination ? buildCountryBorderGeometry([destination], GLOBE_RADIUS * 1.009) : null),
    [destination],
  );
  const hoverBorderGeo = useMemo(
    () =>
      hoveredCountry &&
      hoveredCountry.id !== origin?.id &&
      hoveredCountry.id !== destination?.id
        ? buildCountryBorderGeometry([hoveredCountry], GLOBE_RADIUS * 1.008)
        : null,
    [hoveredCountry, origin, destination],
  );

  useEffect(() => {
    return () => {
      satelliteTex.dispose();
      specTex.dispose();
      allBordersGeo.dispose();
      graticuleGeo.dispose();
      document.body.style.cursor = 'auto';
    };
  }, [satelliteTex, specTex, allBordersGeo, graticuleGeo]);

  useEffect(() => () => originBorderGeo?.dispose(), [originBorderGeo]);
  useEffect(() => () => destBorderGeo?.dispose(), [destBorderGeo]);
  useEffect(() => () => hoverBorderGeo?.dispose(), [hoverBorderGeo]);

  useEffect(() => {
    if (origin && destination) {
      const vA = latLngToVec3(origin.lat, origin.lng, 1).normalize();
      const vB = latLngToVec3(destination.lat, destination.lng, 1).normalize();
      const mid = vA.add(vB);
      if (mid.lengthSq() < 0.001) {
        mid.set(vB.z, 0.4, -vB.x);
      }
      mid.normalize();
      targetCamDirRef.current = mid;
      focusingRef.current = true;
    } else if (origin) {
      targetCamDirRef.current = latLngToVec3(origin.lat, origin.lng, 1).normalize();
      focusingRef.current = true;
    } else {
      focusingRef.current = false;
      targetCamDirRef.current = null;
    }
  }, [origin, destination, flightRunKey]);

  useFrame((_, delta) => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate =
        motionEnabled && !draggingRef.current && !hoveredCountry && !focusingRef.current;
    }

    if (focusingRef.current && targetCamDirRef.current && !draggingRef.current) {
      const dist = camera.position.length() || 6.3;
      const desired = targetCamDirRef.current.clone().multiplyScalar(dist);
      const currentDir = camera.position.clone().normalize();
      const targetDir = targetCamDirRef.current;
      const angle = currentDir.angleTo(targetDir);
      if (angle < 0.025) {
        camera.position.copy(desired);
        focusingRef.current = false;
      } else {
        const nextDir = currentDir
          .lerp(targetDir, 1 - Math.exp(-delta * 4.2))
          .normalize();
        camera.position.copy(nextDir.multiplyScalar(dist));
      }
      camera.lookAt(0, 0, 0);
      controlsRef.current?.update();
    }
  });

  const handleSpherePointerMove = (e) => {
    if (!e.uv) return;
    const now = performance.now();
    if (now - lastMoveAtRef.current < 40) return;
    lastMoveAtRef.current = now;
    const lng = e.uv.x * 360 - 180;
    const lat = e.uv.y * 180 - 90;
    const hit = findCountryAtLatLng(lat, lng);
    if (hit) {
      hoverCoordRef.current = latLngToVec3(hit.labelLat, hit.labelLng, GLOBE_RADIUS * 1.05);
      onHoverCountry(hit);
      document.body.style.cursor = 'pointer';
    } else {
      onHoverCountry(null);
      document.body.style.cursor = 'grab';
    }
  };

  const handleSphereClick = (e) => {
    if (e.delta > 6 || !e.uv) return;
    const lng = e.uv.x * 360 - 180;
    const lat = e.uv.y * 180 - 90;
    const hit = findCountryAtLatLng(lat, lng);
    if (hit) {
      onSelectCountry(hit);
    }
  };

  const originColor = isDark ? '#2dd4bf' : '#0b7a69';
  const destColor = isDark ? '#38bdf8' : '#0284c7';

  return (
    <>
      <ambientLight intensity={isDark ? 0.95 : 1.15} />
      <directionalLight position={[6, 4, 5]} intensity={1.75} color="#f5fffc" />
      <directionalLight position={[-5, -3, -4]} intensity={0.55} color="#2dd4bf" />

      <mesh
        onPointerMove={handleSpherePointerMove}
        onPointerOut={() => {
          onHoverCountry(null);
          document.body.style.cursor = 'auto';
        }}
        onClick={handleSphereClick}
      >
        <sphereGeometry args={[GLOBE_RADIUS, 64, 64]} />
        <meshPhongMaterial
          map={satelliteTex}
          specularMap={specTex}
          specular={new THREE.Color('#2d7c86')}
          shininess={14}
        />
      </mesh>

      <lineSegments geometry={graticuleGeo}>
        <lineBasicMaterial color="#7ae4d1" transparent opacity={0.14} />
      </lineSegments>

      <lineSegments geometry={allBordersGeo}>
        <lineBasicMaterial color="#d8f5ef" transparent opacity={0.44} />
      </lineSegments>

      {hoverBorderGeo && (
        <lineSegments geometry={hoverBorderGeo}>
          <lineBasicMaterial color="#7ae4d1" transparent opacity={0.95} />
        </lineSegments>
      )}

      {originBorderGeo && (
        <lineSegments geometry={originBorderGeo}>
          <lineBasicMaterial color={originColor} transparent opacity={1} />
        </lineSegments>
      )}

      {destBorderGeo && (
        <lineSegments geometry={destBorderGeo}>
          <lineBasicMaterial color={destColor} transparent opacity={1} />
        </lineSegments>
      )}

      <AtmosphereHalo isDark={isDark} />

      {hoveredCountry &&
        hoveredCountry.id !== origin?.id &&
        hoveredCountry.id !== destination?.id &&
        hoverCoordRef.current && (
          <Html position={hoverCoordRef.current} center zIndexRange={[10, 0]}>
            <div className="ts-globe-hover-tag">{hoveredCountry.name}</div>
          </Html>
        )}

      {origin && (
        <BeaconPin
          country={origin}
          color={originColor}
          label={origin.name}
          variant="origin"
          motionEnabled={motionEnabled}
        />
      )}
      {destination && (
        <BeaconPin
          country={destination}
          color={destColor}
          label={destination.name}
          variant="destination"
          motionEnabled={motionEnabled}
        />
      )}

      {origin && destination && (
        <FlightAnimationRig
          origin={origin}
          destination={destination}
          flightRunKey={flightRunKey}
          onPhaseChange={onPhaseChange}
          motionEnabled={motionEnabled}
          isDark={isDark}
        />
      )}

      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        enableZoom
        minDistance={4.2}
        maxDistance={9.0}
        rotateSpeed={0.62}
        zoomSpeed={0.65}
        autoRotateSpeed={0.55}
        onStart={() => {
          draggingRef.current = true;
          focusingRef.current = false;
        }}
        onEnd={() => {
          draggingRef.current = false;
        }}
      />
    </>
  );
}

export default function WorldRouteGlobeSection({ onPlanRoute }) {
  const { theme, motionEnabled } = useTheme();
  const isDark = theme === 'dark';
  const sectionRef = useRef(null);
  const [inView, setInView] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 680 : false,
  );
  const countries = useMemo(() => getWorldCountries(), []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 680);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: '160px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const byId = useMemo(() => {
    const map = new Map();
    countries.forEach((c) => map.set(c.id, c));
    return map;
  }, [countries]);

  const sortedCountries = useMemo(
    () => [...countries].sort((a, b) => a.name.localeCompare(b.name)),
    [countries],
  );

  // Clean default state: no preselected origin or destination
  const [originId, setOriginId] = useState('');
  const [destId, setDestId] = useState('');
  const [hoveredCountry, setHoveredCountry] = useState(null);
  const [flightRunKey, setFlightRunKey] = useState(1);
  const [flightPhase, setFlightPhase] = useState('Taking off');

  const origin = originId ? byId.get(originId) || null : null;
  const destination = destId ? byId.get(destId) || null : null;

  const distanceKm = useMemo(
    () => (origin && destination ? greatCircleKm(origin, destination) : 0),
    [origin, destination],
  );

  const feasibility = useMemo(() => {
    if (!origin || !destination) return null;
    return assessCorridorFeasibility(
      { country: origin.name, lat: origin.lat, lng: origin.lng },
      { country: destination.name, lat: destination.lat, lng: destination.lng },
    );
  }, [origin, destination]);

  // Exact selection sequence:
  // 1st click -> Departure/origin
  // 2nd click -> Destination + animate route
  // 3rd click (after route selected) -> Reset previous route, clicked country becomes new departure
  const handleSelectOnGlobe = useCallback(
    (country) => {
      if (!country) return;
      if (!originId) {
        setOriginId(country.id);
        setDestId('');
      } else if (!destId) {
        if (country.id === originId) return;
        setDestId(country.id);
        setFlightRunKey((k) => k + 1);
      } else {
        setOriginId(country.id);
        setDestId('');
      }
    },
    [originId, destId],
  );

  const handleSwap = () => {
    if (!originId || !destId) return;
    setOriginId(destId);
    setDestId(originId);
    setFlightRunKey((k) => k + 1);
  };

  const handleBuildItinerary = () => {
    if (!origin || !destination || !onPlanRoute) return;
    onPlanRoute({
      origin: {
        label: `${origin.capital}, ${origin.name}`,
        city: origin.capital,
        country: origin.name,
        location: { lat: origin.lat, lng: origin.lng },
        source: 'globe',
      },
      destination: {
        label: `${destination.capital}, ${destination.name}`,
        city: destination.capital,
        country: destination.name,
        location: { lat: destination.lat, lng: destination.lng },
        source: 'globe',
      },
    });
  };

  return (
    <section
      ref={sectionRef}
      id="world-route-globe"
      className="ts-world-globe-section"
      aria-label="Explore the World 3D Globe"
    >
      <div className="ts-world-globe-inner">
        <header className="ts-world-globe-header">
          <div>
            <h2 className="ts-world-globe-title">Explore the World</h2>
            <p className="ts-world-globe-sub">
              Select two countries and watch your journey come to life.
            </p>
          </div>

          <div className="ts-globe-controls-bar">
            <div className="ts-globe-select-group">
              <label htmlFor="globe-origin-select">
                <span className="ts-globe-dot-origin" /> Origin
              </label>
              <select
                id="globe-origin-select"
                value={originId}
                onChange={(e) => {
                  const nextOrigin = e.target.value;
                  if (nextOrigin && nextOrigin === destId) setDestId('');
                  setOriginId(nextOrigin);
                  if (nextOrigin && destId && nextOrigin !== destId) {
                    setFlightRunKey((k) => k + 1);
                  }
                }}
              >
                <option value="">Select origin</option>
                {sortedCountries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="ts-globe-swap-btn"
              onClick={handleSwap}
              disabled={!originId || !destId}
              aria-label="Swap departure and destination"
              title="Swap countries"
            >
              <ArrowLeftRight size={15} />
            </button>

            <div className="ts-globe-select-group">
              <label htmlFor="globe-dest-select">
                <span className="ts-globe-dot-dest" /> Destination
              </label>
              <select
                id="globe-dest-select"
                value={destId}
                onChange={(e) => {
                  const nextDest = e.target.value;
                  if (nextDest && nextDest === originId) return;
                  setDestId(nextDest);
                  if (originId && nextDest) {
                    setFlightRunKey((k) => k + 1);
                  }
                }}
              >
                <option value="">Select destination</option>
                {sortedCountries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </header>

        {/* Floating Borderless 3D Globe Stage */}
        <div className="ts-world-globe-stage">
          <div className="ts-world-globe-canvas">
            <WebGLErrorBoundary
              fallback={
                <div className="ts-globe-webgl-fallback">
                  <Compass size={32} />
                  <p>
                    Interactive 3D Earth requires WebGL.
                    {origin && destination
                      ? ` Selected route: ${origin.name} → ${destination.name} (~${distanceKm.toLocaleString()} km).`
                      : ' Select two countries to preview a route.'}
                  </p>
                </div>
              }
            >
              <Canvas
                dpr={[1, 1.5]}
                frameloop={inView ? 'always' : 'demand'}
                style={{ width: '100%', height: '100%', display: 'block', background: 'transparent' }}
                camera={{ position: [0, 0.35, isMobile ? 7.3 : 6.1], fov: 40 }}
                gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
              >
                <EarthScene
                  countries={countries}
                  origin={origin}
                  destination={destination}
                  hoveredCountry={hoveredCountry}
                  onHoverCountry={setHoveredCountry}
                  onSelectCountry={handleSelectOnGlobe}
                  flightRunKey={flightRunKey}
                  onPhaseChange={setFlightPhase}
                  motionEnabled={motionEnabled}
                  isDark={isDark}
                />
              </Canvas>
            </WebGLErrorBoundary>
          </div>

          {/* Subtle dynamic status / telemetry below the floating globe */}
          {!origin && !destination && (
            <div className="ts-globe-prompt-row">
              <span className="ts-globe-prompt-pill">Select a country to begin.</span>
            </div>
          )}

          {origin && !destination && (
            <div className="ts-globe-prompt-row">
              <span className="ts-globe-prompt-pill is-origin-picked">
                Departure: <strong>{origin.name}</strong> — Click another country to set destination.
              </span>
            </div>
          )}

          {origin && destination && (
            <div className="ts-globe-hud-row">
              <div className="ts-globe-telemetry-card">
                <div className="ts-globe-telemetry-route">
                  <span className="ts-globe-plane-badge" aria-hidden="true">
                    <PlaneTakeoff size={16} />
                  </span>
                  <strong>
                    {origin.name} → {destination.name}
                  </strong>
                  <span className="ts-globe-phase-pill">{flightPhase}</span>
                </div>
                <div className="ts-globe-telemetry-meta">
                  <span className="tabular-nums">~ {distanceKm.toLocaleString()} km</span>
                  <span aria-hidden="true">|</span>
                  <span className="tabular-nums">{formatFlightDuration(distanceKm)}</span>
                  {feasibility?.summary && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{feasibility.summary.split('·')[0].trim()}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="ts-globe-actions">
                <button
                  type="button"
                  className="ts-globe-replay-btn"
                  onClick={() => setFlightRunKey((k) => k + 1)}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  Replay flight
                </button>
                <button
                  type="button"
                  className="ts-globe-plan-btn"
                  onClick={handleBuildItinerary}
                >
                  <Sparkles size={15} aria-hidden="true" />
                  Build itinerary
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
