/* global process */

const API_EXPRESS_URL = 'https://api.apiexpress.in/v1/fuel/price';

function validPrice(value, unit) {
  const amount = Number(value?.price ?? value?.amount ?? value);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { amount, unit };
}

function normalizeFuelResponse(data) {
  const prices = {};
  for (const type of ['petrol', 'diesel', 'cng']) {
    const unit = type === 'cng' ? 'per kg' : 'per litre';
    const value = validPrice(data?.[type] ?? data?.prices?.[type] ?? data?.data?.[type], unit);
    if (value) prices[type] = value;
  }
  return prices;
}

export default async function handler(req, res) {
  const requested = String(req.query?.city || '').trim();
  if (!requested) {
    return res.status(400).json({ available: false, prices: {}, reason: 'Choose an origin city to check fuel prices.' });
  }

  const city = requested.split(',')[0].trim();
  const state = String(req.query?.state || requested.split(',')[1] || '').trim();
  const apiKey = process.env.API_EXPRESS_FUEL_API_KEY;

  if (!apiKey) {
    return res.status(200).json({
      available: false, city, prices: {}, source: '', updatedAt: null,
      reason: 'Fuel price provider is not connected yet. Add the API Express key in Netlify to enable automatic petrol, diesel and CNG prices.',
      setupRequired: true,
    });
  }

  try {
    const url = new URL(API_EXPRESS_URL);
    url.searchParams.set('city', city);
    if (state) url.searchParams.set('state', state);

    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json', Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(10000),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || data?.status === 'error' || data?.status === 'failed') {
      const message = data?.message || data?.error || `Fuel provider returned HTTP ${response.status}`;
      console.error('API Express fuel lookup failed:', message);
      return res.status(200).json({
        available: false, city, prices: {}, source: '', updatedAt: null,
        reason: response.status === 401 || response.status === 403
          ? 'Fuel provider rejected the API key. Check API_EXPRESS_FUEL_API_KEY in Netlify.'
          : 'Fuel provider could not return prices right now. Please try again shortly.',
      });
    }

    const prices = normalizeFuelResponse(data);
    const hasPrices = Object.keys(prices).length > 0;
    return res.status(200).json({
      available: hasPrices,
      city: data.city || city,
      locationType: 'city',
      prices,
      source: data.source || 'API Express',
      updatedAt: data.updated || data.updated_at || data.updatedAt || null,
      reason: hasPrices
        ? (prices.cng ? '' : 'CNG price is not available for this city.')
        : 'The provider returned no fuel prices for this city. Try a nearby major city.',
      setupRequired: false,
    });
  } catch (error) {
    console.error('Fuel price lookup request failed:', error?.message || error);
    return res.status(200).json({
      available: false, city, prices: {}, source: '', updatedAt: null,
      reason: 'Fuel price provider could not be reached. Please try again shortly.',
    });
  }
}
