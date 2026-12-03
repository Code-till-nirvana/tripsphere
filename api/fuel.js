/* global process */

// Public city-price pages; no visitor API key or client-side scraping.
// Only use a source when its page contains all three city prices and a recent date.
const SOURCES = [
  (city) => ({ name: 'FuelPriceToday.in', url: `https://www.fuelpricetoday.in/${slug(city)}/` }),
  (city, state) => ({ name: 'TimesAuto', url: `https://www.timesauto.net/fuel-price/${slug(state)}/${slug(city)}` }),
  (city, state) => ({ name: 'Roz Ka Bhav', url: `https://rozkabhav.com/fuel-price-in-${slug(city)}-${slug(state)}/` }),
];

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
    .replace(/&#8377;|&rupee;/gi, '₹')
    .replace(/&#x20b9;/gi, '₹')
    .replace(/\s+/g, ' ');
}

function priceNear(text, label, unitPattern) {
  const re = new RegExp(`(?:^|\\\\b)${label}\\\\b(?:(?!\\\\b(?:Petrol|Diesel|CNG)\\\\b)[\\\\s\\\\S]){0,140}?(?:₹|Rs\\\\.?\\\\s*)([0-9]{2,3}(?:\\\\.[0-9]{1,2})?)\\\\s*(?:${unitPattern})?`, 'i');
  const match = text.match(re);
  const amount = Number(match?.[1]);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function parseDate(text) {
  const match = text.match(/(?:Updated|Last updated|As of)\\s*(?:Today at\\s*)?([0-9]{1,2}\\s+[A-Za-z]{3,9}\\s+20[0-9]{2})/i)
    || text.match(/(20[0-9]{2}-[0-9]{2}-[0-9]{2})/);
  if (!match) return null;
  const date = new Date(match[1]);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function isRecent(updatedAt) {
  if (!updatedAt) return false;
  const age = Date.now() - new Date(updatedAt).getTime();
  return age >= -6 * 60 * 60 * 1000 && age <= 48 * 60 * 60 * 1000;
}

async function readSource(source) {
  const response = await fetch(source.url, {
    headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': 'Mozilla/5.0 (compatible; TripSphereFuelPrice/1.0)' },
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error(`${source.name} HTTP ${response.status}`);
  const text = pageText(await response.text());
  const petrol = priceNear(text, 'Petrol', '(?:per\\s*lit(?:re|er)|/\\s*l(?:tr)?|₹\\s*/\\s*l)?');
  const diesel = priceNear(text, 'Diesel', '(?:per\\s*lit(?:re|er)|/\\s*l(?:tr)?|₹\\s*/\\s*l)?');
  const cng = priceNear(text, 'CNG', '(?:per\\s*kg|/\\s*kg)?');
  const updatedAt = parseDate(text);
  if (!petrol || !diesel || !cng || !updatedAt || !isRecent(updatedAt)) {
    throw new Error(`${source.name} did not return a complete, recent city price set`);
  }
  return {
    available: true,
    prices: {
      petrol: { amount: petrol, unit: 'per litre' },
      diesel: { amount: diesel, unit: 'per litre' },
      cng: { amount: cng, unit: 'per kg' },
    },
    source: source.name,
    sourceUrl: source.url,
    updatedAt,
  };
}

export default async function handler(req, res) {
  const requested = String(req.query?.city || '').trim();
  const state = String(req.query?.state || '').trim();
  if (!requested) return res.status(400).json({ available: false, prices: {}, reason: 'Choose an origin city to check fuel prices.' });

  const city = requested.split(',')[0].trim();
  const resolvedState = state || requested.split(',')[1]?.trim() || '';
  const errors = [];
  for (const buildSource of SOURCES) {
    const source = buildSource(city, resolvedState);
    try {
      const result = await readSource(source);
      return res.status(200).json({
        ...result, city, state: resolvedState,
        reason: '', fetchedAt: new Date().toISOString(),
      });
    } catch (error) {
      errors.push(`${source.name}: ${error?.message || 'unavailable'}`);
      console.warn('Fuel source unavailable:', errors.at(-1));
    }
  }

  return res.status(200).json({
    available: false, city, state: resolvedState, prices: {},
    source: '', sourceUrl: '', updatedAt: null,
    reason: 'No source returned a complete, recently dated petrol, diesel and CNG price set for this city. Try again later.',
    diagnostics: process.env.NODE_ENV === 'development' ? errors : undefined,
  });
}
