const CACHE_MS = 5 * 60 * 1000;

export async function getFuelPrices(place, { signal, fetcher = fetch, forceRefresh = false, location = null } = {}) {
  const label = String(place || '').trim();
  const [city = '', ...rest] = label.split(',').map((part) => part.trim());
  if (!city) return { available: false, prices: {}, reason: 'Choose a city to check fuel prices.' };
  const state = rest[0] || '';
  const key = 'tripsphere:fuel-prices:' + label.toLowerCase();

  if (!forceRefresh) {
    try {
      const cached = JSON.parse(localStorage.getItem(key) || 'null');
      if (cached?.cachedAt && Date.now() - cached.cachedAt < CACHE_MS && cached.value?.available) {
        return { ...cached.value, cached: true };
      }
    } catch { /* Storage may be disabled. */ }
  }

  const params = new URLSearchParams({ city: city, refresh: String(Date.now()) });
  if (state) params.set('state', state);
  if (Number.isFinite(Number(location?.lat)) && Number.isFinite(Number(location?.lng))) {
    params.set('lat', String(location.lat));
    params.set('lng', String(location.lng));
  }
  const response = await fetcher('/api/fuel?' + params.toString(), {
    signal: signal,
    cache: 'no-store',
    headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
  });
  let data;
  try { data = await response.json(); }
  catch { throw new Error('Fuel price service returned an invalid response.'); }
  if (!response.ok) throw new Error(data.reason || data.error || ('Fuel price lookup failed (HTTP ' + response.status + ').'));
  if (data.available && (data.prices?.petrol?.amount || data.prices?.diesel?.amount)) {
    try { localStorage.setItem(key, JSON.stringify({ value: data, cachedAt: Date.now() })); } catch { /* Cache is optional. */ }
  }
  return data;
}

export function fuelPriceForVehicle(result, vehicleType) {
  const key = vehicleType === 'electric' ? 'electricity' : vehicleType;
  const value = result?.prices?.[key];
  return Number.isFinite(Number(value?.amount)) && Number(value.amount) > 0 ? value : null;
}
