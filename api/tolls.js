/* global process */

const TOLL_DATASET_URL = 'https://raw.githubusercontent.com/ForceGT/india-toll-plazas/main/data/latest.json';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const ROUTE_MATCH_METERS = 350;
let cachedPlazas = null;

function pointToSegmentDistance(pLat, pLng, aLng, aLat, bLng, bLat) {
  const cosLat = Math.cos((pLat * Math.PI) / 180);
  const mPerDegLat = 111132.92;
  const mPerDegLng = 111412.84 * cosLat;
  const px = pLng * mPerDegLng;
  const py = pLat * mPerDegLat;
  const ax = aLng * mPerDegLng;
  const ay = aLat * mPerDegLat;
  const bx = bLng * mPerDegLng;
  const by = bLat * mPerDegLat;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return {
    distance: Math.hypot(px - (ax + t * dx), py - (ay + t * dy)),
    t,
  };
}

function parseCharge(raw) {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!text) return null;
  const num = Number(text);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function isClosedLoopMarker(name = '') {
  return /close\s*loop|entry\s*exit|virtual/i.test(String(name));
}

async function fetchTollDataset() {
  if (cachedPlazas && Date.now() - cachedPlazas.fetchedAt < CACHE_TTL_MS) {
    return cachedPlazas;
  }
  const response = await fetch(TOLL_DATASET_URL, {
    headers: { Accept: 'application/json', 'User-Agent': 'TripSphereTolls/1.0' },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Toll dataset returned HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('Toll dataset returned no plazas');
  }
  const compact = data
    .map((item) => {
      const lat = Number(item.latitude);
      const lng = Number(item.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !item.tollplaza_name) return null;
      return {
        name: String(item.tollplaza_name).replace(/\s+/g, ' ').trim(),
        lat,
        lng,
        nh: item.nh_no ? String(item.nh_no).trim() : '',
        charge: parseCharge(item.car_single),
      };
    })
    .filter(Boolean);

  cachedPlazas = { plazas: compact, fetchedAt: Date.now() };
  return cachedPlazas;
}

function matchPlazasAlongRoute(plazas, coordinates) {
  let minLat = 90;
  let maxLat = -90;
  let minLng = 180;
  let maxLng = -180;
  for (const point of coordinates) {
    const lng = Number(point?.[0]);
    const lat = Number(point?.[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }

  const pad = 0.02;
  const matched = [];

  for (const plaza of plazas) {
    if (
      plaza.lat < minLat - pad ||
      plaza.lat > maxLat + pad ||
      plaza.lng < minLng - pad ||
      plaza.lng > maxLng + pad
    ) {
      continue;
    }

    let bestDist = Infinity;
    let bestOrder = 0;
    for (let i = 0; i < coordinates.length - 1; i += 1) {
      const a = coordinates[i];
      const b = coordinates[i + 1];
      if (!a || !b) continue;
      const { distance, t } = pointToSegmentDistance(plaza.lat, plaza.lng, a[0], a[1], b[0], b[1]);
      if (distance < bestDist) {
        bestDist = distance;
        bestOrder = i + t;
      }
    }

    if (bestDist <= ROUTE_MATCH_METERS) {
      if (plaza.charge === null && isClosedLoopMarker(plaza.name)) continue;
      matched.push({
        name: plaza.nh ? `${plaza.name} (NH-${plaza.nh})` : plaza.name,
        charge: plaza.charge,
        currency: 'INR',
        order: bestOrder,
      });
    }
  }

  matched.sort((a, b) => a.order - b.order);
  return matched.map(({ name, charge, currency }) => ({ name, charge, currency }));
}

async function fetchFromCustomProvider(coordinates, vehicleType) {
  const endpoint = process.env.TOLL_PRICE_API_URL;
  if (!endpoint) return null;
  const headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
  if (process.env.TOLL_PRICE_API_KEY) headers.Authorization = `Bearer ${process.env.TOLL_PRICE_API_KEY}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({ coordinates, vehicleType }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Provider returned ${response.status}`);
  const data = await response.json();
  const plazas = Array.isArray(data.plazas)
    ? data.plazas
        .filter((item) => item && typeof item.name === 'string')
        .map((item) => ({
          name: item.name,
          charge: parseCharge(item.charge),
          currency: item.currency || 'INR',
        }))
    : [];
  const complete = data.complete === true && plazas.every((item) => Number.isFinite(item.charge));
  const total = complete && Number.isFinite(Number(data.total)) ? Number(data.total) : null;
  return {
    available: plazas.length > 0,
    complete,
    plazas,
    total,
    source: data.source || '',
    updatedAt: data.updatedAt || null,
    reason: complete ? '' : 'Toll coverage or rates are incomplete; verify before travel.',
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ available: false, complete: false, plazas: [], error: 'Use POST for a toll route query.' });
  }
  const coordinates = req.body?.coordinates;
  const vehicleType = String(req.body?.vehicleType || 'car');
  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    return res.status(400).json({ available: false, complete: false, plazas: [], error: 'A valid route is required.' });
  }

  try {
    const custom = await fetchFromCustomProvider(coordinates, vehicleType);
    if (custom) return res.status(200).json(custom);
  } catch (error) {
    console.error('Custom toll provider failed:', error);
    return res.status(200).json({
      available: false,
      complete: false,
      plazas: [],
      total: null,
      source: '',
      updatedAt: null,
      reason: 'Toll rates are temporarily unavailable from the configured provider.',
    });
  }

  try {
    const { plazas: dataset, fetchedAt } = await fetchTollDataset();
    const plazas = matchPlazasAlongRoute(dataset, coordinates);
    const complete = plazas.every((item) => Number.isFinite(item.charge));
    const total = complete ? plazas.reduce((sum, item) => sum + item.charge, 0) : null;
    return res.status(200).json({
      available: true,
      complete,
      plazas,
      total,
      source: 'NHAI & State Highway Toll Dataset',
      updatedAt: new Date(fetchedAt).toISOString(),
      reason:
        plazas.length === 0
          ? 'No toll plazas found along this route.'
          : complete
            ? ''
            : 'Some toll plazas on this route have no published car rate; verify before travel.',
    });
  } catch (error) {
    console.error('Toll dataset lookup failed:', error);
    return res.status(200).json({
      available: false,
      complete: false,
      plazas: [],
      total: null,
      source: '',
      updatedAt: null,
      reason: 'Toll rates are temporarily unavailable. Please retry shortly.',
    });
  }
}
