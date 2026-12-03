const CACHE_MS = 15 * 60 * 1000;

export async function getFuelPrices(place, { signal, fetcher = fetch } = {}) {
  const label = String(place || '').trim();
  const [city = '', ...rest] = label.split(',').map((part) => part.trim());
  const state = rest[0] || '';
  const key = `tripsphere:fuel-prices:${label.toLowerCase()}`;
  try {
    const cached = JSON.parse(localStorage.getItem(key) || 'null');
    if (cached?.cachedAt && Date.now() - cached.cachedAt < CACHE_MS) return { ...cached.value, cached: true };
  } catch { /* Storage may be disabled. */ }

  const params = new URLSearchParams({ city });
  if (state) params.set('state', state);
  const response = await fetcher(`/api/fuel?${params.toString()}`, {
    signal, headers: { Accept: 'application/json' },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Fuel prices could not be checked.');
  if (data.available) {
    try { localStorage.setItem(key, JSON.stringify({ value: data, cachedAt: Date.now() })); } catch { /* Cache is optional. */ }
  }
  return data;
}

export function fuelPriceForVehicle(result, vehicleType) {
  const key = vehicleType === 'electric' ? 'electricity' : vehicleType;
  const value = result?.prices?.[key];
  return Number.isFinite(Number(value?.amount)) && Number(value.amount) > 0 ? value : null;
}
