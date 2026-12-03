/* global process */
export default async function handler(req, res) {
  const city = String(req.query?.city || '').trim();
  if (!city) return res.status(400).json({ available: false, error: 'Choose an origin city to check fuel prices.' });
  const endpoint = process.env.FUEL_PRICE_API_URL;
  if (!endpoint) return res.status(200).json({ available: false, source: '', updatedAt: null, prices: {}, reason: 'No verified fuel-price provider is configured.' });
  try {
    const url = new URL(endpoint);
    url.searchParams.set('city', city);
    const headers = { Accept: 'application/json' };
    if (process.env.FUEL_PRICE_API_KEY) headers.Authorization = `Bearer ${process.env.FUEL_PRICE_API_KEY}`;
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error(`Provider returned ${response.status}`);
    const data = await response.json();
    const prices = {};
    for (const type of ['petrol', 'diesel', 'cng', 'electricity']) {
      const item = data.prices?.[type];
      if (Number.isFinite(Number(item?.amount)) && Number(item.amount) > 0) prices[type] = { amount: Number(item.amount), unit: item.unit || '' };
    }
    return res.status(200).json({ available: Object.keys(prices).length > 0, city: data.city || city, prices, source: data.source || '', updatedAt: data.updatedAt || null, reason: Object.keys(prices).length ? '' : 'The configured source returned no verified prices.' });
  } catch (error) {
    console.error('Fuel price provider failed:', error);
    return res.status(200).json({ available: false, city, prices: {}, source: '', updatedAt: null, reason: 'Fuel prices are temporarily unavailable from the configured provider.' });
  }
}

