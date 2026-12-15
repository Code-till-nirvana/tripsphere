import * as THREE from 'three';
import worldLow from '@amcharts/amcharts5-geodata/worldLow.js';

export const GLOBE_RADIUS = 2.15;

// Major capital / aviation hub overrides so flights originate from meaningful
// geographic cities instead of empty geometric bounding-box centers.
const HUB_COORDS = {
  IN: { lat: 28.6139, lng: 77.209, capital: 'New Delhi' },
  RU: { lat: 55.7558, lng: 37.6173, capital: 'Moscow' },
  CN: { lat: 39.9042, lng: 116.4074, capital: 'Beijing' },
  US: { lat: 39.8283, lng: -98.5795, capital: 'United States' },
  GB: { lat: 51.5072, lng: -0.1276, capital: 'London' },
  FR: { lat: 48.8566, lng: 2.3522, capital: 'Paris' },
  DE: { lat: 52.52, lng: 13.405, capital: 'Berlin' },
  IT: { lat: 41.9028, lng: 12.4964, capital: 'Rome' },
  ES: { lat: 40.4168, lng: -3.7038, capital: 'Madrid' },
  CH: { lat: 46.948, lng: 7.4474, capital: 'Bern' },
  JP: { lat: 35.6762, lng: 139.6503, capital: 'Tokyo' },
  AU: { lat: -33.8688, lng: 151.2093, capital: 'Sydney' },
  CA: { lat: 45.4215, lng: -75.6972, capital: 'Ottawa' },
  BR: { lat: -23.5505, lng: -46.6333, capital: 'São Paulo' },
  AE: { lat: 25.2048, lng: 55.2708, capital: 'Dubai' },
  TH: { lat: 13.7563, lng: 100.5018, capital: 'Bangkok' },
  ID: { lat: -6.2088, lng: 106.8456, capital: 'Jakarta' },
  SG: { lat: 1.3521, lng: 103.8198, capital: 'Singapore' },
  EG: { lat: 30.0444, lng: 31.2357, capital: 'Cairo' },
  TR: { lat: 41.0082, lng: 28.9784, capital: 'Istanbul' },
  KR: { lat: 37.5665, lng: 126.978, capital: 'Seoul' },
  MX: { lat: 19.4326, lng: -99.1332, capital: 'Mexico City' },
  ZA: { lat: -26.2041, lng: 28.0473, capital: 'Johannesburg' },
};

/**
 * Convert geographic (lat, lng) to Three.js SphereGeometry coordinates.
 * Matches SphereGeometry equirectangular UV parameterization:
 *   uv.x = (lng + 180) / 360
 *   uv.y = (lat + 90) / 180
 */
export function latLngToVec3(lat, lng, radius = GLOBE_RADIUS) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lng + 180) * Math.PI) / 180;
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

/**
 * Great-circle Haversine distance in km.
 */
export function greatCircleKm(a, b) {
  if (!a || !b) return 0;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s)));
}

function ringArea(ring = []) {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum * 0.5);
}

function ringCentroid(ring = []) {
  if (!ring.length) return { lat: 0, lng: 0 };
  let sumLng = 0;
  let sumLat = 0;
  for (let i = 0; i < ring.length; i += 1) {
    sumLng += ring[i][0];
    sumLat += ring[i][1];
  }
  return {
    lng: sumLng / ring.length,
    lat: sumLat / ring.length,
  };
}

let cachedCountries = null;

export function getWorldCountries() {
  if (cachedCountries) return cachedCountries;
  const features = worldLow?.features || [];
  cachedCountries = features
    .filter((f) => f?.geometry && f?.properties?.id && f?.properties?.name)
    .map((f) => {
      const id = f.properties.id;
      const name = f.properties.name;
      const polygons =
        f.geometry.type === 'Polygon'
          ? [f.geometry.coordinates]
          : f.geometry.type === 'MultiPolygon'
            ? f.geometry.coordinates
            : [];

      // Choose largest outer ring centroid (avoids island skew) + compute bounding box
      let mainRing = [];
      let bestArea = -1;
      let minLng = Infinity;
      let maxLng = -Infinity;
      let minLat = Infinity;
      let maxLat = -Infinity;
      for (const poly of polygons) {
        const outer = poly[0] || [];
        for (let k = 0; k < outer.length; k += 1) {
          const [pLng, pLat] = outer[k];
          if (pLng < minLng) minLng = pLng;
          if (pLng > maxLng) maxLng = pLng;
          if (pLat < minLat) minLat = pLat;
          if (pLat > maxLat) maxLat = pLat;
        }
        const a = ringArea(outer);
        if (a > bestArea) {
          bestArea = a;
          mainRing = outer;
        }
      }
      const center = ringCentroid(mainRing);
      const hub = HUB_COORDS[id];

      return {
        id,
        name,
        capital: hub?.capital || name,
        lat: hub?.lat ?? center.lat,
        lng: hub?.lng ?? center.lng,
        labelLat: center.lat,
        labelLng: center.lng,
        bbox: { minLat, maxLat, minLng, maxLng },
        polygons,
      };
    });
  return cachedCountries;
}

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function findCountryAtLatLng(lat, lng) {
  const countries = getWorldCountries();
  for (const country of countries) {
    const b = country.bbox;
    if (b && (lat < b.minLat || lat > b.maxLat || lng < b.minLng || lng > b.maxLng)) {
      continue;
    }
    for (const poly of country.polygons) {
      const outer = poly[0];
      if (!outer || !pointInRing(lng, lat, outer)) continue;
      let inHole = false;
      for (let h = 1; h < poly.length; h += 1) {
        if (pointInRing(lng, lat, poly[h])) {
          inHole = true;
          break;
        }
      }
      if (!inHole) return country;
    }
  }
  return null;
}

/**
 * Generates an aligned 2048x1024 satellite-inspired equirectangular Earth texture
 * from the exact worldLow GeoJSON landmasses so oceans, biome gradients, coastal
 * shelves, and country coastlines align 1:1 with the 3D vector border overlay.
 */
export function createEarthSatelliteTexture(countries = getWorldCountries()) {
  const isCompact = typeof window !== 'undefined' && window.innerWidth < 768;
  const w = isCompact ? 1024 : 2048;
  const h = isCompact ? 512 : 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Deep ocean bathymetry gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
  oceanGrad.addColorStop(0.0, '#0c334a');
  oceanGrad.addColorStop(0.18, '#062033');
  oceanGrad.addColorStop(0.5, '#041a2b');
  oceanGrad.addColorStop(0.82, '#062236');
  oceanGrad.addColorStop(1.0, '#0d3448');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle oceanic bathymetric ridges & currents
  for (let i = 0; i < 42; i += 1) {
    const cx = ((i * 397) % w);
    const cy = ((i * 211) % h);
    const rad = 110 + (i % 5) * 55;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(18, 92, 118, 0.18)' : 'rgba(8, 52, 74, 0.22)');
    g.addColorStop(1, 'rgba(4, 26, 43, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const project = (lng, lat) => [((lng + 180) / 360) * w, ((90 - lat) / 180) * h];

  // Coastal turquoise shelf glow under landmasses
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(34, 184, 159, 0.24)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (const country of countries) {
    for (const poly of country.polygons) {
      const outer = poly[0];
      if (!outer || outer.length < 3) continue;
      outer.forEach(([lng, lat], idx) => {
        const [x, y] = project(lng, lat);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    }
  }
  ctx.stroke();
  ctx.restore();

  // Clip to landmass silhouette and paint rich satellite latitude biomes + terrain mottling
  ctx.save();
  ctx.beginPath();
  for (const country of countries) {
    for (const poly of country.polygons) {
      for (const ring of poly) {
        if (!ring || ring.length < 3) continue;
        ring.forEach(([lng, lat], idx) => {
          const [x, y] = project(lng, lat);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
      }
    }
  }
  ctx.clip('evenodd');

  // Latitude-driven natural satellite biome bands (tundra -> temperate forest -> arid belt -> tropics)
  const biomeGrad = ctx.createLinearGradient(0, 0, 0, h);
  biomeGrad.addColorStop(0.0, '#c6d9dc');   // Arctic ice
  biomeGrad.addColorStop(0.11, '#587467');  // Boreal / Siberia / Northern Canada
  biomeGrad.addColorStop(0.24, '#244d38');  // Eurasian / North American forests
  biomeGrad.addColorStop(0.36, '#6f7349');  // Subtropical plains & Mediterranean
  biomeGrad.addColorStop(0.43, '#8f7c52');  // Sahara / Arabian / Rajasthan desert belt
  biomeGrad.addColorStop(0.51, '#1d5637');  // Equatorial rainforest (Amazon, Congo, SE Asia)
  biomeGrad.addColorStop(0.62, '#356040');  // Southern savanna / highlands
  biomeGrad.addColorStop(0.76, '#5c6b54');  // Patagonia / Southern arid
  biomeGrad.addColorStop(0.91, '#bfd3d8');  // Antarctic margin
  biomeGrad.addColorStop(1.0, '#dce8ec');
  ctx.fillStyle = biomeGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle continental terrain relief blobs (deserts, mountain ranges, vegetation contrast)
  const reliefSpots = [
    { x: 0.54, y: 0.36, r: 155, c: 'rgba(178, 152, 102, 0.36)' }, // Sahara
    { x: 0.62, y: 0.38, r: 90, c: 'rgba(170, 146, 98, 0.34)' },  // Arabia
    { x: 0.72, y: 0.37, r: 115, c: 'rgba(56, 102, 62, 0.28)' },  // India monsoon green
    { x: 0.74, y: 0.29, r: 130, c: 'rgba(128, 122, 92, 0.28)' }, // Tibetan plateau / Gobi
    { x: 0.22, y: 0.31, r: 120, c: 'rgba(118, 114, 86, 0.24)' }, // Rockies
    { x: 0.34, y: 0.56, r: 110, c: 'rgba(18, 78, 44, 0.36)' },   // Amazon basin
    { x: 0.87, y: 0.64, r: 95, c: 'rgba(164, 116, 76, 0.34)' },  // Australian Outback
    { x: 0.53, y: 0.22, r: 135, c: 'rgba(42, 82, 58, 0.3)' },    // Europe / Western Russia
  ];
  reliefSpots.forEach((s) => {
    const g = ctx.createRadialGradient(s.x * w, s.y * h, 10, s.x * w, s.y * h, s.r);
    g.addColorStop(0, s.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  // Subtle mountain ridge shading
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  for (let i = 0; i < 600; i += 1) {
    const rx = ((i * 733 + 11) % w);
    const ry = ((i * 419 + 29) % h);
    ctx.fillRect(rx, ry, (i % 7) + 2, 1.5);
  }
  ctx.restore();

  // Crisp light-cyan/ivory country borders baked lightly onto surface for anti-aliased depth
  ctx.strokeStyle = 'rgba(220, 246, 241, 0.42)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (const country of countries) {
    for (const poly of country.polygons) {
      for (const ring of poly) {
        if (!ring || ring.length < 2) continue;
        ring.forEach(([lng, lat], idx) => {
          const [x, y] = project(lng, lat);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
      }
    }
  }
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a paired land/ocean roughness texture (matte land, sleek specular oceans).
 */
export function createEarthSpecularTexture(countries = getWorldCountries()) {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Oceans smoother (brighter specular / lower roughness)
  ctx.fillStyle = '#3d4f58';
  ctx.fillRect(0, 0, w, h);

  const project = (lng, lat) => [((lng + 180) / 360) * w, ((90 - lat) / 180) * h];
  ctx.fillStyle = '#0c0c0c'; // Land non-specular
  ctx.beginPath();
  for (const country of countries) {
    for (const poly of country.polygons) {
      for (const ring of poly) {
        if (!ring || ring.length < 3) continue;
        ring.forEach(([lng, lat], idx) => {
          const [x, y] = project(lng, lat);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
      }
    }
  }
  ctx.fill('evenodd');

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds Three.js BufferGeometry segments for all world borders or a single country.
 */
export function buildCountryBorderGeometry(countries, radius = GLOBE_RADIUS * 1.003) {
  const positions = [];
  for (const country of countries) {
    for (const poly of country.polygons) {
      for (const ring of poly) {
        if (!ring || ring.length < 2) continue;
        for (let i = 0; i < ring.length - 1; i += 1) {
          const [lng1, lat1] = ring[i];
          const [lng2, lat2] = ring[i + 1];
          // Avoid wrapping artifacts across the antimeridian +/-180 deg
          if (Math.abs(lng2 - lng1) > 170) continue;
          const p1 = latLngToVec3(lat1, lng1, radius);
          const p2 = latLngToVec3(lat2, lng2, radius);
          positions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

/**
 * Builds a smooth 3D elevated great-circle curve from origin -> destination
 * with realistic takeoff/landing surface touchpoints and parabolic cruise arc.
 */
export function buildFlightTrajectory(origin, destination, radius = GLOBE_RADIUS, segments = 120) {
  const vStart = latLngToVec3(origin.lat, origin.lng, 1).normalize();
  const vEnd = latLngToVec3(destination.lat, destination.lng, 1).normalize();
  const angularDist = vStart.angleTo(vEnd);
  const maxAlt = Math.min(0.62, Math.max(0.14, angularDist * 0.24));

  const points = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    // Spherical linear interpolation on unit sphere
    let dir;
    if (angularDist < 0.001) {
      dir = vStart.clone();
    } else {
      const sinOmega = Math.sin(angularDist);
      const a = Math.sin((1 - t) * angularDist) / sinOmega;
      const b = Math.sin(t * angularDist) / sinOmega;
      dir = vStart.clone().multiplyScalar(a).add(vEnd.clone().multiplyScalar(b)).normalize();
    }

    // Smooth takeoff ramp + gentle belly + soft touch-down taper
    const arcEnvelope = Math.sin(Math.PI * t);
    const altitude = 0.014 + Math.pow(arcEnvelope, 0.85) * maxAlt;
    points.push(dir.multiplyScalar(radius + altitude));
  }

  return new THREE.CatmullRomCurve3(points);
}
