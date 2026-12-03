/* global process */

const API_MITRA_BASE = 'https://api.apimitra.in/fuel';

function cleanLocation(value = '') {
  return String(value).split(',')[0].trim();
}

function validPrice(value) {
  const amount = Number(value?.price ?? value?.amount ?? value);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { amount, unit: value?.unit === 'per_kg' || value?.unit === 'kg' ? 'per kg' : 'per litre' };
}

function normalizeApiMitra(data) {
  const row = data?.price || data?.data?.price || data?.data || data;
  const prices = {};
  const petrol = validPrice(row?.petrol);
  const diesel = validPrice(row?.diesel);
  if (petrol) prices.petrol = { ...petrol, unit: 'per litre' };
  if (diesel) prices.diesel = { ...diesel, unit: 'per litre' };
  return {
    prices,
    city: row?.location || data?.city || data?.location || '',
    source: data?.source || 'API Mitra (daily India fuel-price feed)',
    updatedAt: data?.updated_at || data?.fetched_at || data?.updatedAt || null,
  };
}

async function getApiMitraPrices(city, state) {
  const url = new URL(API_MITRA_BASE);
  if (city) url.searchParams.set('city', city);
  if (state) url.searchParams.set('state', state);
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`API Mitra returned ${response.status}`);
  const data = await response.json();
  if (data?.status && data.status !== 'ok') throw new Error(data.message || 'Fuel data source returned no result');
  return normalizeApiMitra(data);
}

async function getOptionalProviderPrices(city) {
  const endpoint = process.env.FUEL_PRICE_API_URL;
  if (!endpoint) return {};
  try {
    const url = new URL(endpoint);
    url.searchParams.set('city', city);
    const headers = { Accept: 'application/json' };
    if (process.env.FUEL_PRICE_API_KEY) headers.Authorization = `Bearer ${process.env.FUEL_PRICE_API_KEY}`;
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(7000) });
    if (!response.ok) throw new Error(`Configured fuel provider returned ${response.status}`);
    const data = await response.json();
    const raw = data.prices || data.fuels || data.data?.fuels || data.data || {};
    const prices = {};
    for (const type of ['petrol', 'diesel', 'cng']) {
      const value = raw[type] || raw[type.toUpperCase()];
      const normalized = validPrice(value?.price ?? value?.amount ?? value);
      if (normalized) prices[type] = { ...normalized, unit: type === 'cng' ? 'per kg' : 'per litre' };
    }
    return {
      prices,
      source: data.source || 'Configured fuel-price provider',
      updatedAt: data.updatedAt || data.updated_at || data.date || null,
      city: data.city || '',
    };
  } catch (error) {
    console.warn('Optional fuel provider unavailable:', error?.message || error);
    return {};
  }
}

export default async function handler(req, res) {
  const requested = String(req.query?.city || '').trim();
  if (!requested) return res.status(400).json({ available: false, error: 'Choose an origin city to check fuel prices.' });

  const city = cleanLocation(requested);
  const state = cleanLocation(req.query?.state || requested.split(',')[1] || '');
  try {
    let primary;
    try {
      primary = await getApiMitraPrices(city, '');
      if (!Object.keys(primary.prices).length) throw new Error('No city-level price row');
    } catch {
      // If a city is not in the provider's city list, use the state's published rate.
      primary = await getApiMitraPrices('', state);
      primary.city = primary.city || state;
      primary.locationType = 'state';
    }

    const supplemental = await getOptionalProviderPrices(city);
    const prices = { ...primary.prices, ...supplemental.prices };
    const hasPrices = Object.keys(prices).length > 0;
    return res.status(200).json({
      available: hasPrices,
      city: primary.city || supplemental.city || city,
      locationType: primary.locationType || 'city',
      prices,
      source: [primary.source, supplemental.source].filter(Boolean).join(' + '),
      updatedAt: supplemental.updatedAt || primary.updatedAt || null,
      reason: hasPrices
        ? (prices.cng ? '' : 'Petrol and diesel are available. CNG is not supplied by the free city-price feed for this location.')
        : 'No fuel-price data is currently available for this city or state.',
    });
  } catch (error) {
    console.error('Fuel price lookup failed:', error);
    return res.status(200).json({
      available: false, city, prices: {}, source: '', updatedAt: null,
      reason: 'Fuel prices are temporarily unavailable. Please try again shortly.',
    });
  }
}
