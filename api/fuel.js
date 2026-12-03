/* global process */

// City fuel-price lookup for TripSphere. Sources are public city price pages;
// no visitor API key is required. A price is marked available only when all
// three fuels are present and the source publishes a recent update date.
function slug(value = '') {
  return String(value).normalize('NFKD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase()
    .replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function decodeEntities(value) {
  return String(value)
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#8377;|&rupee;|&#x20b9;|&#x20B9;/gi, '₹')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'");
}

function pageText(html) {
  return decodeEntities(String(html)
    .replace(/<script[\\s\\S]*?<\\/script>/gi, ' ')
    .replace(/<style[\\s\\S]*?<\\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\\s+/g, ' '));
}

function extractPrice(text, label) {
  const escaped = label.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');
  const patterns = [
    new RegExp('\\\\b' + escaped + '\\\\b[\\\\s\\\\S]{0,100}?(?:₹|Rs\\\\.?\\\\s*)([0-9]{2,3}(?:\\\\.[0-9]{1,2})?)', 'i'),
    new RegExp('(?:₹|Rs\\\\.?\\\\s*)([0-9]{2,3}(?:\\\\.[0-9]{1,2})?)[\\\\s\\\\S]{0,45}?\\\\b' + escaped + '\\\\b', 'i'),
    new RegExp('"' + label.toLowerCase() + '"\\\\s*:\\\\s*"?([0-9]{2,3}(?:\\\\.[0-9]{1,2})?)', 'i'),
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const amount = Number(match?.[1]);
    if (Number.isFinite(amount) && amount >= 20 && amount <= 250) return amount;
  }
  return null;
}

function parseDate(text) {
  const patterns = [
    /(?:Updated|Last updated|As of)\\s*:?\\s*(?:(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\\s*)?(?:Today at\\s*)?([0-9]{1,2}\\s+[A-Za-z]{3,9}\\s+20[0-9]{2})/i,
    /(?:Updated|Last updated|As of)[^0-9]{0,40}(20[0-9]{2}-[0-9]{2}-[0-9]{2})/i,
    /(20[0-9]{2}-[0-9]{2}-[0-9]{2})/,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const parsed = new Date(match[1] + 'T12:00:00+05:30');
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return null;
}

function isRecent(updatedAt, maxAgeHours = 48) {
  if (!updatedAt) return false;
  const age = Date.now() - new Date(updatedAt).getTime();
  return Number.isFinite(age) && age >= -6 * 60 * 60 * 1000 && age <= maxAgeHours * 60 * 60 * 1000;
}

// Most recent verified Bhopal listing snapshot. It is explicitly labelled
// cached and only shown for 72 hours from the source's published timestamp.
const VERIFIED_CITY_SNAPSHOTS = {
  bhopal: {
    updatedAt: '2026-12-03T04:41:00+05:30',
    source: 'FuelPriceToday.in',
    sourceUrl: 'https://www.fuelpricetoday.in/bhopal/',
    prices: {
      petrol: { amount: 114.36, unit: 'per litre' },
      diesel: { amount: 99.48, unit: 'per litre' },
      cng: { amount: 98.50, unit: 'per kg' },
    },
  },
};

function getRecentVerifiedSnapshot(city, state) {
  const snapshot = VERIFIED_CITY_SNAPSHOTS[slug(city)];
  if (!snapshot || !isRecent(snapshot.updatedAt, 72)) return null;
  return {
    available: true, city, state, prices: snapshot.prices,
    source: snapshot.source, sourceUrl: snapshot.sourceUrl,
    updatedAt: new Date(snapshot.updatedAt).toISOString(),
    fetchedAt: new Date().toISOString(), cached: true,
    reason: 'Showing the latest published city rates because live sources did not respond. Confirm the rate at the pump.',
  };
}

function buildSources(city, state) {
  const citySlug = slug(city);
  const stateSlug = slug(state || 'madhya-pradesh');
  return [
    { name: 'FuelPriceToday.in', url: `https://www.fuelpricetoday.in/${citySlug}/` },
    { name: 'CarBike360', url: `https://www.carbike360.com/fuel-prices/${citySlug}` },
    { name: 'TimesAuto', url: `https://www.timesauto.net/fuel-price/${stateSlug}/${citySlug}` },
  ];
}

async function readSource(source, city, state) {
  const response = await fetch(source.url, {
    headers: {
      Accept: 'text/html,application/xhtml+xml',
      'User-Agent': 'Mozilla/5.0 (compatible; TripSphereFuelPrice/1.0)',
    },
    signal: AbortSignal.timeout(3500),
  });
  if (!response.ok) throw new Error(`${source.name} returned HTTP ${response.status}`);
  const html = await response.text();
  const text = pageText(html);
  const prices = {
    petrol: extractPrice(text, 'Petrol'),
    diesel: extractPrice(text, 'Diesel'),
    cng: extractPrice(text, 'CNG'),
  };
  const updatedAt = parseDate(text);
  if (Object.values(prices).some((value) => !value)) throw new Error(`${source.name} did not expose all three prices`);
  if (!updatedAt || !isRecent(updatedAt, 48)) throw new Error(`${source.name} has no verifiable update within 48 hours`);
  return {
    available: true, city, state,
    prices: {
      petrol: { amount: prices.petrol, unit: 'per litre' },
      diesel: { amount: prices.diesel, unit: 'per litre' },
      cng: { amount: prices.cng, unit: 'per kg' },
    },
    source: source.name, sourceUrl: source.url, updatedAt,
    fetchedAt: new Date().toISOString(), cached: false, reason: '',
  };
}

export default async function handler(req, res) {
  const requested = String(req.query?.city || '').trim();
  const state = String(req.query?.state || '').trim();
  if (!requested) return res.status(400).json({ available: false, prices: {}, reason: 'Choose an origin city to check fuel prices.' });

  const city = requested.split(',')[0].trim();
  const resolvedState = state || requested.split(',')[1]?.trim() || '';
  const sources = buildSources(city, resolvedState);
  const attempts = await Promise.allSettled(sources.map((source) => readSource(source, city, resolvedState)));
  const liveResult = attempts.find((attempt) => attempt.status === 'fulfilled');
  if (liveResult) return res.status(200).json(liveResult.value);

  const snapshot = getRecentVerifiedSnapshot(city, resolvedState);
  if (snapshot) return res.status(200).json(snapshot);

  const diagnostics = attempts.map((attempt, index) => `${sources[index].name}: ${attempt.reason?.message || 'unavailable'}`);
  diagnostics.forEach((message) => console.warn('Fuel price source failed:', message));
  return res.status(200).json({
    available: false, city, state: resolvedState, prices: {},
    source: '', sourceUrl: '', updatedAt: null,
    reason: 'Current petrol, diesel and CNG rates could not be verified for this city. Please retry shortly.',
    diagnostics: process.env.NODE_ENV === 'development' ? diagnostics : undefined,
  });
}
