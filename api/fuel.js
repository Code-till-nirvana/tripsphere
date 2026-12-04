/* global process */

const DATA_JSON_URL = 'https://www.fuelpricetoday.in/data.json';
const CACHE_TTL_MS = 30 * 60 * 1000;
let cachedDataset = null;

const CITY_ALIASES = {
  delhi: 'new delhi',
  bangalore: 'bengaluru',
  gurugram: 'gurgaon',
  prayagraj: 'allahabad',
  vadodara: 'baroda',
  kochi: 'cochin',
  thiruvananthapuram: 'trivandrum',
  varanasi: 'banaras',
  mysuru: 'mysore',
  mangaluru: 'mangalore',
  belagavi: 'belgaum',
  hubballi: 'hubli',
  kalaburagi: 'gulbarga',
  shivamogga: 'shimoga',
  puducherry: 'pondicherry',
  vizag: 'visakhapatnam',
};

const PAGE_SLUGS = {
  'new delhi': 'delhi',
  bengaluru: 'bangalore',
};

function normalizeName(value = '') {
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function slug(value = '') {
  return normalizeName(value).replace(/\s+/g, '-');
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

function validPrice(value) {
  const num = Number(value);
  return value !== null && value !== undefined && String(value).trim() !== '' && Number.isFinite(num) && num >= 20 && num <= 250
    ? num
    : null;
}

async function fetchDataset() {
  if (cachedDataset && Date.now() - cachedDataset.fetchedAt < CACHE_TTL_MS) {
    return cachedDataset.data;
  }
  const response = await fetch(DATA_JSON_URL, {
    headers: { Accept: 'application/json', 'User-Agent': 'TripSphereFuelPrice/1.0' },
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`FuelPriceToday data.json returned HTTP ${response.status}`);
  const data = await response.json();
  if (!data || !Array.isArray(data.cities) || data.cities.length === 0) {
    throw new Error('FuelPriceToday data.json returned no cities');
  }
  cachedDataset = { data, fetchedAt: Date.now() };
  return data;
}

function findCityMatch(cities, cityQuery, stateQuery, lat, lng) {
  const target = normalizeName(cityQuery);
  const aliasTarget = CITY_ALIASES[target] || target;
  const stateTarget = normalizeName(stateQuery);

  // 1. Exact normalized name or alias match
  const exact = cities.find((c) => {
    const n = normalizeName(c.name);
    return n === target || n === aliasTarget || (CITY_ALIASES[n] && CITY_ALIASES[n] === target);
  });
  if (exact) return { entry: exact, approximate: false };

  // 2. Partial match within same state (or overall if no state)
  const candidates = stateTarget
    ? cities.filter((c) => normalizeName(c.state).includes(stateTarget) || stateTarget.includes(normalizeName(c.state)))
    : cities;
  const partialPool = candidates.length ? candidates : cities;
  const partial = partialPool.find((c) => {
    const n = normalizeName(c.name);
    return n.includes(target) || target.includes(n) || n.includes(aliasTarget);
  });
  if (partial) return { entry: partial, approximate: false };

  // 3. Nearest city by coordinates if lat/lng are provided
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    const pool = candidates.length ? candidates : cities;
    let nearest = null;
    let bestKm = Infinity;
    for (const c of pool) {
      const cLat = Number(c.lat);
      const cLng = Number(c.lng);
      if (!Number.isFinite(cLat) || !Number.isFinite(cLng)) continue;
      const km = haversineKm(lat, lng, cLat, cLng);
      if (km < bestKm) {
        bestKm = km;
        nearest = c;
      }
    }
    if (nearest && bestKm <= 300) {
      return { entry: nearest, approximate: true, distanceKm: Math.round(bestKm) };
    }
  }

  // 4. Fallback to first major city in the requested state
  if (candidates.length) {
    return { entry: candidates[0], approximate: true, distanceKm: null };
  }

  return null;
}

function findNearbyCng(cities, entry) {
  const direct = validPrice(entry.cng);
  if (direct !== null) return { amount: direct, note: '' };

  const eLat = Number(entry.lat);
  const eLng = Number(entry.lng);
  if (!Number.isFinite(eLat) || !Number.isFinite(eLng)) return { amount: null, note: '' };

  const stateNorm = normalizeName(entry.state);
  let best = null;
  let bestKm = Infinity;
  for (const c of cities) {
    const cng = validPrice(c.cng);
    if (cng === null) continue;
    const cLat = Number(c.lat);
    const cLng = Number(c.lng);
    if (!Number.isFinite(cLat) || !Number.isFinite(cLng)) continue;
    const km = haversineKm(eLat, eLng, cLat, cLng);
    const sameState = normalizeName(c.state) === stateNorm;
    if (km <= (sameState ? 150 : 60) && km < bestKm) {
      bestKm = km;
      best = { amount: cng, city: c.name };
    }
  }
  return best ? { amount: best.amount, note: `CNG rate from nearby ${best.city}` } : { amount: null, note: '' };
}

async function fetchFromCityPage(city, state) {
  const norm = normalizeName(city);
  const pageSlug = PAGE_SLUGS[norm] || PAGE_SLUGS[CITY_ALIASES[norm] || ''] || slug(city);
  const url = `https://www.fuelpricetoday.in/${pageSlug}/`;
  const response = await fetch(url, {
    headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': 'TripSphereFuelPrice/1.0' },
    signal: AbortSignal.timeout(4500),
  });
  if (!response.ok) throw new Error(`FuelPriceToday.in returned HTTP ${response.status}`);
  const html = await response.text();
  const jsonMatch = html.match(/<script[^>]*id="city-data"[^>]*>([\s\S]*?)<\/script>/i);
  if (!jsonMatch) throw new Error('FuelPriceToday.in city-data block not found');
  const parsed = JSON.parse(jsonMatch[1]);
  const petrol = validPrice(parsed.petrol);
  const diesel = validPrice(parsed.diesel);
  const cng = validPrice(parsed.cng);
  if (petrol === null && diesel === null) throw new Error('No valid fuel prices in city-data');
  const prices = {};
  if (petrol !== null) prices.petrol = { amount: petrol, unit: 'per litre' };
  if (diesel !== null) prices.diesel = { amount: diesel, unit: 'per litre' };
  if (cng !== null) prices.cng = { amount: cng, unit: 'per kg' };
  return {
    available: true,
    city: parsed.name || city,
    state: parsed.state || state,
    prices,
    source: 'FuelPriceToday.in',
    sourceUrl: url,
    updatedAt: parsed.updated ? new Date(parsed.updated).toISOString() : new Date().toISOString(),
    fetchedAt: new Date().toISOString(),
    cached: false,
    reason: cng === null ? 'CNG rate is not listed for this city.' : '',
  };
}

async function fetchFromCustomProvider(city, state) {
  const endpoint = process.env.FUEL_PRICE_API_URL;
  if (!endpoint) return null;
  const url = new URL(endpoint);
  url.searchParams.set('city', city);
  if (state) url.searchParams.set('state', state);
  const headers = { Accept: 'application/json' };
  if (process.env.FUEL_PRICE_API_KEY) headers.Authorization = `Bearer ${process.env.FUEL_PRICE_API_KEY}`;
  const response = await fetch(url.toString(), { headers, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Custom fuel provider returned HTTP ${response.status}`);
  const data = await response.json();
  return {
    available: Boolean(data?.prices && Object.keys(data.prices).length),
    city: data.city || city,
    state: data.state || state,
    prices: data.prices || {},
    source: data.source || 'Configured fuel provider',
    sourceUrl: data.sourceUrl || endpoint,
    updatedAt: data.updatedAt || new Date().toISOString(),
    fetchedAt: new Date().toISOString(),
    cached: false,
    reason: data.reason || '',
  };
}

export default async function handler(req, res) {
  const requested = String((req.query && req.query.city) || '').trim();
  const state = String((req.query && req.query.state) || '').trim();
  const lat = req.query?.lat !== undefined && req.query.lat !== '' ? Number(req.query.lat) : NaN;
  const lng = req.query?.lng !== undefined && req.query.lng !== '' ? Number(req.query.lng) : NaN;

  if (!requested) {
    return res.status(400).json({ available: false, prices: {}, reason: 'Choose an origin city to check fuel prices.' });
  }

  const city = requested.split(',')[0].trim();
  const resolvedState = state || requested.split(',')[1]?.trim() || '';

  try {
    const custom = await fetchFromCustomProvider(city, resolvedState);
    if (custom?.available) return res.status(200).json(custom);
  } catch (error) {
    console.warn('Custom fuel provider failed:', error.message);
  }

  try {
    const dataset = await fetchDataset();
    const match = findCityMatch(dataset.cities, city, resolvedState, lat, lng);
    if (match) {
      const { entry, approximate, distanceKm } = match;
      const petrol = validPrice(entry.petrol);
      const diesel = validPrice(entry.diesel);
      const cngInfo = findNearbyCng(dataset.cities, entry);
      if (petrol !== null || diesel !== null) {
        const prices = {};
        if (petrol !== null) prices.petrol = { amount: petrol, unit: 'per litre' };
        if (diesel !== null) prices.diesel = { amount: diesel, unit: 'per litre' };
        if (cngInfo.amount !== null) prices.cng = { amount: cngInfo.amount, unit: 'per kg' };

        const pageSlug = PAGE_SLUGS[normalizeName(entry.name)] || slug(entry.name);
        const notes = [];
        if (approximate) {
          notes.push(
            distanceKm != null
              ? `Using ${entry.name} (${distanceKm} km from ${city}) as the nearest city with published rates.`
              : `Using ${entry.name} (${entry.state}) as the state reference city for ${city}.`
          );
        }
        if (cngInfo.note) notes.push(cngInfo.note);
        else if (cngInfo.amount === null) notes.push('CNG rate is not listed for this city.');

        const updatedIso = entry.priceUpdated
          ? new Date(`${entry.priceUpdated}T06:00:00+05:30`).toISOString()
          : dataset.lastUpdated || new Date().toISOString();

        return res.status(200).json({
          available: true,
          city: entry.name,
          state: entry.state || resolvedState,
          prices,
          source: 'FuelPriceToday.in',
          sourceUrl: `https://www.fuelpricetoday.in/${pageSlug}/`,
          updatedAt: updatedIso,
          fetchedAt: new Date().toISOString(),
          cached: false,
          approximate,
          reason: notes.join(' '),
        });
      }
    }
  } catch (error) {
    console.warn('FuelPriceToday data.json failed:', error.message);
  }

  try {
    const pageResult = await fetchFromCityPage(city, resolvedState);
    return res.status(200).json(pageResult);
  } catch (error) {
    console.warn('FuelPriceToday city page failed:', error.message);
  }

  return res.status(200).json({
    available: false,
    city,
    state: resolvedState,
    prices: {},
    source: '',
    sourceUrl: '',
    updatedAt: null,
    reason: `Current petrol, diesel and CNG rates could not be verified for ${city}. You can enter a manual price below.`,
  });
}
