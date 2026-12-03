/* global process */

// Public, city-specific fuel-price pages. No visitor API key is required.
// A result is shown only when all three fuel types and a current update date are found.
function slug(value = '') {
  return String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function pageText(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#8377;|&rupee;|&#x20b9;/gi, '₹')
    .replace(/\s+/g, ' ');
}

function extractPrice(text, label, nextLabels) {
  const stop = nextLabels.join('|');
  const patterns = [
    new RegExp('(?:^|\\b)' + label + '\\b(?:(?!\\b(?:' + stop + ')\\b)[\\s\\S]){0,180}?(?:₹|Rs\\.?\\s*)([0-9]{2,3}(?:\\.[0-9]{1,2})?)', 'i'),
    new RegExp('(?:₹|Rs\\.?\\s*)([0-9]{2,3}(?:\\.[0-9]{1,2})?)[\\s\\S]{0,35}?(?:' + label + ')', 'i'),
    new RegExp('"' + label.toLowerCase() + '"\\s*:\\s*"?([0-9]{2,3}(?:\\.[0-9]{1,2})?)', 'i'),
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const amount = Number(match?.[1]);
    if (Number.isFinite(amount) && amount >= 20 && amount <= 250) return amount;
  }
  return null;
}

function parseDate(text) {
  const match = text.match(/(?:Updated|Last updated|As of)\\s*:?\\s*(?:(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\\s*)?(?:Today at\\s*)?([0-9]{1,2}\\s+[A-Za-z]{3,9}\\s+20[0-9]{2})/i)
    || text.match(/(20[0-9]{2}-[0-9]{2}-[0-9]{2})/);
  if (!match) return null;
  const parsed = new Date(match[1] + 'T12:00:00+05:30');
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function isRecent(updatedAt) {
  if (!updatedAt) return false;
  const age = Date.now() - new Date(updatedAt).getTime();
  return age >= -6 * 60 * 60 * 1000 && age <= 48 * 60 * 60 * 1000;
}

// Last verified public Bhopal listing snapshot. It is only used when live
// pages cannot be fetched, and only while its published update is <48h old.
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
  if (!snapshot || !isRecent(snapshot.updatedAt)) return null;
  return {
    available: true,
    city,
    state,
    prices: snapshot.prices,
    source: snapshot.source,
    sourceUrl: snapshot.sourceUrl,
    updatedAt: new Date(snapshot.updatedAt).toISOString(),
    fetchedAt: new Date().toISOString(),
    cached: true,
    reason: 'Showing the latest verified published city rates because live source pages could not be reached. Confirm at the pump.',
  };
}

function buildSources(city, state) {
  const citySlug = slug(city);
  const stateSlug = slug(state || 'madhya-pradesh');
  return [
    { name: 'CarBike360', url: `https://www.carbike360.com/fuel-prices/${citySlug}` },
    { name: 'FuelPriceToday.in', url: `https://www.fuelpricetoday.in/${citySlug}/` },
    { name: 'TimesAuto', url: `https://www.timesauto.net/fuel-price/${stateSlug}/${citySlug}` },
  ];
}

async function readSource(source) {
  const response = await fetch(source.url, {
    headers: {
      Accept: 'text/html,application/xhtml+xml',
      'User-Agent': 'Mozilla/5.0 (compatible; TripSphereFuelPrice/1.0)',
    },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`${source.name} returned HTTP ${response.status}`);
  const html = await response.text();
  const text = pageText(html);
  const petrol = extractPrice(text, 'Petrol', ['Diesel', 'CNG']);
  const diesel = extractPrice(text, 'Diesel', ['CNG', 'Petrol']);
  const cng = extractPrice(text, 'CNG', ['Petrol', 'Diesel']);
  const updatedAt = parseDate(text);
  if (!petrol || !diesel || !cng) throw new Error(`${source.name} page did not expose all three fuel prices`);
  if (!updatedAt || !isRecent(updatedAt)) throw new Error(`${source.name} page has no verifiable update date within 48 hours`);
  return {
    available: true,
    city: source.city,
    state: source.state,
    prices: {
      petrol: { amount: petrol, unit: 'per litre' },
      diesel: { amount: diesel, unit: 'per litre' },
      cng: { amount: cng, unit: 'per kg' },
    },
    source: source.name,
    sourceUrl: source.url,
    updatedAt,
    fetchedAt: new Date().toISOString(),
    reason: '',
  };
}

export default async function handler(req, res) {
  const requested = String(req.query?.city || '').trim();
  const state = String(req.query?.state || '').trim();
  if (!requested) return res.status(400).json({ available: false, prices: {}, reason: 'Choose an origin city to check fuel prices.' });

  const city = requested.split(',')[0].trim();
  const resolvedState = state || requested.split(',')[1]?.trim() || '';
  const diagnostics = [];
  for (const source of buildSources(city, resolvedState)) {
    source.city = city;
    source.state = resolvedState;
    try {
      const result = await readSource(source);
      return res.status(200).json(result);
    } catch (error) {
      diagnostics.push(`${source.name}: ${error?.message || 'unavailable'}`);
      console.warn('Fuel price source failed:', diagnostics.at(-1));
    }
  }

  const snapshot = getRecentVerifiedSnapshot(city, resolvedState);
  if (snapshot) {
    console.warn('Using recent verified fuel-price snapshot after live-source failures.');
    return res.status(200).json(snapshot);
  }

  return res.status(200).json({
    available: false, city, state: resolvedState, prices: {},
    source: '', sourceUrl: '', updatedAt: null,
    reason: 'Live fuel prices could not be verified from the public sources just now. Please retry shortly.',
    diagnostics: process.env.NODE_ENV === 'development' ? diagnostics : undefined,
  });
}
