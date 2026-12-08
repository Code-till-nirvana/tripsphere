/* eslint-disable react/prop-types */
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

const POPULAR_CODES = ['IN', 'RU', 'CN', 'US', 'JP', 'FR', 'GB', 'AE', 'CH', 'AU', 'DE', 'IT'];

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
  // Parallels (latitude)
  for (let lat = -75; lat <= 75; lat += step) {
    for (let lng = -180; lng < 180; lng += 6) {
      const p1 = latLngToVec3(lat, lng, radius);
      const p2 = latLngToVec3(lat, lng + 6, radius);
      positions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    }
  }
  // Meridians (longitude)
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

function AtmosphereHalo({ radius = GLOBE_RADIUS }) {
  const shaderMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          glowColor: { value: new THREE.Color('#22d3ee') },
        },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vPositionNormal;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            vPositionNormal = normalize((modelViewMatrix * vec4(position, 1.0)).xyz);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 glowColor;
          varying vec3 vNormal;
          varying vec3 vPositionNormal;
          void main() {
            float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
            gl_FragColor = vec4(glowColor, clamp(intensity * 0.58, 0.0, 0.52));
          }
        `,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => () => shaderMat.dispose(), [shaderMat]);

  return (
    <mesh material={shaderMat} scale={1.085}>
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
      {/* Glowing sphere beacon */}
      <mesh position={[0, 0.06, 0]}>
        <sphereGeometry args={[0.042, 14, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.1} />
      </mesh>
      {/* Expanding surface ripple */}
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
}) {
  const planeRef = useRef();
  const progressRef = useRef(0);
  const lastPhaseRef = useRef('');
  const TRAIL_SEGMENTS = 120;

  const curve = useMemo(() => {
    if (!origin || !destination) return null;
    return buildFlightTrajectory(origin, destination, GLOBE_RADIUS, TRAIL_SEGMENTS);
  }, [origin, destination]);

  // Progressive glowing cyan route line buffer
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
      // Complete takeoff -> cruise -> land in ~7.2 seconds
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

    // Reveal progressive route behind the jet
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

    // Radial outward direction from Earth core keeps wings level with the horizon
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

    // Takeoff pitch-up (-X nose up) and landing nose flare transitions
    if (u < 0.14) {
      const climbAngle = (1 - u / 0.14) * 0.28;
      planeRef.current.rotateX(-climbAngle);
    } else if (u > 0.86 && u < 0.995) {
      const landT = (u - 0.86) / 0.135;
      const descentPitch = (1 - landT) * 0.14;
      planeRef.current.rotateX(descentPitch);
    }

    // Scale gently on departure/arrival
    const edgeScale =
      u < 0.08 ? 0.65 + (u / 0.08) * 0.35 : u > 0.94 ? 0.72 + ((1 - u) / 0.06) * 0.28 : 1;
    planeRef.current.scale.setScalar(edgeScale);
  });

  if (!curve) return null;

  return (
    <group>
      {/* Subtle reference flight path preview */}
      <line geometry={guideGeo}>
        <lineBasicMaterial color="#38bdf8" transparent opacity={0.22} />
      </line>

      {/* Progressively drawn glowing turquoise route */}
      <line geometry={progressiveGeo}>
        <lineBasicMaterial color="#2dd4bf" transparent opacity={0.95} />
      </line>

      {/* 3D Passenger Aircraft flying along trajectory */}
      <group ref={planeRef}>
        <AircraftMesh scale={0.14} accentColor="#2dd4bf" />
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
}) {
  const { camera } = useThree();
  const controlsRef = useRef();
  const draggingRef = useRef(false);
  const focusingRef = useRef(false);
  const targetCamDirRef = useRef(null);
  const hoverCoordRef = useRef(null);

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

  useEffect(() => {
    return () => {
      originBorderGeo?.dispose();
    };
  }, [originBorderGeo]);

  useEffect(() => {
    return () => {
      destBorderGeo?.dispose();
    };
  }, [destBorderGeo]);

  useEffect(() => {
    return () => {
      hoverBorderGeo?.dispose();
    };
  }, [hoverBorderGeo]);

  // Smoothly swing camera to frame origin + destination whenever selection changes
  useEffect(() => {
    if (origin && destination) {
      const vA = latLngToVec3(origin.lat, origin.lng, 1).normalize();
      const vB = latLngToVec3(destination.lat, destination.lng, 1).normalize();
      const mid = vA.add(vB);
      if (mid.lengthSq() < 0.001) {
        // Nearly antipodal: slightly offset upward so arc is visible
        mid.set(vB.z, 0.4, -vB.x);
      }
      mid.normalize();
      targetCamDirRef.current = mid;
      focusingRef.current = true;
    } else if (origin) {
      targetCamDirRef.current = latLngToVec3(origin.lat, origin.lng, 1).normalize();
      focusingRef.current = true;
    }
  }, [origin, destination, flightRunKey]);

  useFrame((_, delta) => {
    // Pause auto-rotation whenever user drags or hovers over a country
    if (controlsRef.current) {
      controlsRef.current.autoRotate =
        motionEnabled && !draggingRef.current && !hoveredCountry && !focusingRef.current;
    }

    if (focusingRef.current && targetCamDirRef.current && !draggingRef.current) {
      const dist = camera.position.length() || 5.75;
      const desired = targetCamDirRef.current.clone().multiplyScalar(dist);
      const currentDir = camera.position.clone().normalize();
      const targetDir = targetCamDirRef.current;
      // Spherical slerp along orbital radius so camera glides outside the globe cleanly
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
    if (e.delta > 6 || !e.uv) return; // Ignore drag release clicks
    const lng = e.uv.x * 360 - 180;
    const lat = e.uv.y * 180 - 90;
    const hit = findCountryAtLatLng(lat, lng);
    if (hit) {
      onSelectCountry(hit);
    }
  };

  return (
    <>
      <ambientLight intensity={0.95} />
      <directionalLight position={[6, 4, 5]} intensity={1.75} color="#f5fffc" />
      <directionalLight position={[-5, -3, -4]} intensity={0.55} color="#2dd4bf" />

      {/* Main Earth Sphere */}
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

      {/* Latitude / Longitude Graticule */}
      <lineSegments geometry={graticuleGeo}>
        <lineBasicMaterial color="#7ae4d1" transparent opacity={0.14} />
      </lineSegments>

      {/* Clear Country Boundaries */}
      <lineSegments geometry={allBordersGeo}>
        <lineBasicMaterial color="#d8f5ef" transparent opacity={0.44} />
      </lineSegments>

      {/* Highlighted Hover Country Border */}
      {hoverBorderGeo && (
        <lineSegments geometry={hoverBorderGeo}>
          <lineBasicMaterial color="#7ae4d1" transparent opacity={0.95} />
        </lineSegments>
      )}

      {/* Highlighted Origin Border */}
      {originBorderGeo && (
        <lineSegments geometry={originBorderGeo}>
          <lineBasicMaterial color="#2dd4bf" transparent opacity={1} />
        </lineSegments>
      )}

      {/* Highlighted Destination Border */}
      {destBorderGeo && (
        <lineSegments geometry={destBorderGeo}>
          <lineBasicMaterial color="#38bdf8" transparent opacity={1} />
        </lineSegments>
      )}

      {/* Minimal Atmospheric Halo */}
      <AtmosphereHalo />

      {/* Country hover label */}
      {hoveredCountry &&
        hoveredCountry.id !== origin?.id &&
        hoveredCountry.id !== destination?.id &&
        hoverCoordRef.current && (
          <Html position={hoverCoordRef.current} center zIndexRange={[10, 0]}>
            <div className="ts-globe-hover-tag">{hoveredCountry.name}</div>
          </Html>
        )}

      {/* Origin & Destination Pins */}
      {origin && (
        <BeaconPin
          country={origin}
          color="#2dd4bf"
          label={origin.name}
          variant="origin"
          motionEnabled={motionEnabled}
        />
      )}
      {destination && (
        <BeaconPin
          country={destination}
          color="#38bdf8"
          label={destination.name}
          variant="destination"
          motionEnabled={motionEnabled}
        />
      )}

      {/* Live 3D Aircraft Flight Animation */}
      {origin && destination && (
        <FlightAnimationRig
          origin={origin}
          destination={destination}
          flightRunKey={flightRunKey}
          onPhaseChange={onPhaseChange}
          motionEnabled={motionEnabled}
        />
      )}

      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        enableZoom
        minDistance={3.6}
        maxDistance={8.5}
        rotateSpeed={0.62}
        zoomSpeed={0.65}
        autoRotateSpeed={0.45}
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
  const { motionEnabled } = useTheme();
  const countries = useMemo(() => getWorldCountries(), []);

  const byId = useMemo(() => {
    const map = new Map();
    countries.forEach((c) => map.set(c.id, c));
    return map;
  }, [countries]);

  const sortedCountries = useMemo(
    () => [...countries].sort((a, b) => a.name.localeCompare(b.name)),
    [countries],
  );

  // Start with China -> USA featured route matching specification
  const [originId, setOriginId] = useState('CN');
  const [destId, setDestId] = useState('US');
  const [selectionStep, setSelectionStep] = useState('origin'); // 'origin' | 'destination'
  const [hoveredCountry, setHoveredCountry] = useState(null);
  const [flightRunKey, setFlightRunKey] = useState(1);
  const [flightPhase, setFlightPhase] = useState('Taking off');

  const origin = byId.get(originId) || null;
  const destination = byId.get(destId) || null;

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

  const handleSelectOnGlobe = useCallback(
    (country) => {
      if (!country) return;
      if (selectionStep === 'origin') {
        if (country.id === destId) {
          setDestId(originId);
        }
        setOriginId(country.id);
        setSelectionStep('destination');
      } else {
        if (country.id === originId) return;
        setDestId(country.id);
        setSelectionStep('origin');
        setFlightRunKey((k) => k + 1);
      }
    },
    [selectionStep, originId, destId],
  );

  const handlePreset = (oCode, dCode) => {
    setOriginId(oCode);
    setDestId(dCode);
    setSelectionStep('origin');
    setFlightRunKey((k) => k + 1);
  };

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
      id="world-route-globe"
      className="ts-world-globe-section"
      aria-label="Interactive 3D Corridor Globe"
    >
      <div className="ts-world-globe-inner">
        <header className="ts-world-globe-header">
          <div>
            <h2 className="ts-world-globe-title">Global 3D Flight &amp; Corridor Explorer</h2>
            <p className="ts-world-globe-sub">
              Click any two countries directly on Earth—or choose below—to inspect geographic flight
              paths, live aircraft trajectory, and realistic corridor options.
            </p>
          </div>
          <div className="ts-world-globe-presets" role="group" aria-label="Sample international routes">
            <button
              type="button"
              className={`ts-preset-chip ${originId === 'CN' && destId === 'US' ? 'is-active' : ''}`}
              onClick={() => handlePreset('CN', 'US')}
            >
              China → USA
            </button>
            <button
              type="button"
              className={`ts-preset-chip ${originId === 'IN' && destId === 'RU' ? 'is-active' : ''}`}
              onClick={() => handlePreset('IN', 'RU')}
            >
              India → Russia
            </button>
            <button
              type="button"
              className={`ts-preset-chip ${originId === 'IN' && destId === 'JP' ? 'is-active' : ''}`}
              onClick={() => handlePreset('IN', 'JP')}
            >
              India → Japan
            </button>
            <button
              type="button"
              className={`ts-preset-chip ${originId === 'FR' && destId === 'US' ? 'is-active' : ''}`}
              onClick={() => handlePreset('FR', 'US')}
            >
              France → USA
            </button>
          </div>
        </header>

        <div className="ts-world-globe-stage">
          {/* Top-left route selection controls */}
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
                  if (nextOrigin === destId) setDestId(originId);
                  setOriginId(nextOrigin);
                  setFlightRunKey((k) => k + 1);
                }}
              >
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
                  if (nextDest === originId) setOriginId(destId);
                  setDestId(nextDest);
                  setFlightRunKey((k) => k + 1);
                }}
              >
                {sortedCountries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="ts-globe-pick-hint">
              Next click sets:{' '}
              <button
                type="button"
                className="ts-pick-toggle"
                onClick={() =>
                  setSelectionStep((s) => (s === 'origin' ? 'destination' : 'origin'))
                }
              >
                {selectionStep === 'origin' ? 'Departure' : 'Destination'}
              </button>
            </div>
          </div>

          {/* 3D R3F Globe Canvas */}
          <div className="ts-world-globe-canvas">
            <WebGLErrorBoundary
              fallback={
                <div className="ts-globe-webgl-fallback">
                  <Compass size={32} />
                  <p>
                    Interactive 3D Earth requires WebGL. Selected route: {origin?.name} →{' '}
                    {destination?.name} (~{distanceKm.toLocaleString()} km).
                  </p>
                </div>
              }
            >
              <Canvas
                dpr={[1, 1.75]}
                style={{ width: '100%', height: '100%', display: 'block' }}
                camera={{ position: [0, 0.8, 5.75], fov: 42 }}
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
                />
              </Canvas>
            </WebGLErrorBoundary>
          </div>

          {/* Floating telemetry HUD matching reference */}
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

          {/* Quick popular country bar */}
          <div className="ts-globe-quick-row">
            <span className="ts-globe-quick-label">Quick select ({selectionStep}):</span>
            {POPULAR_CODES.map((code) => {
              const c = byId.get(code);
              if (!c) return null;
              const isOrigin = code === originId;
              const isDest = code === destId;
              return (
                <button
                  key={code}
                  type="button"
                  className={`ts-globe-country-pill ${isOrigin ? 'is-origin' : ''} ${
                    isDest ? 'is-dest' : ''
                  }`}
                  onClick={() => handleSelectOnGlobe(c)}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
