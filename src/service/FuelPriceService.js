const CACHE_MS = 15 * 60 * 1000;

export async function getFuelPrices(city, { signal, fetcher = fetch } = {}) {
  const key = `tripsphere:fuel-prices:${String(city || '').trim().toLowerCase()}`;
  try {
    const cached = JSON.parse(localStorage.getItem(key) || 'null');
    if (cached?.cachedAt && Date.now() - cached.cachedAt < CACHE_MS) return { ...cached.value, cached: true };
  } catch { /* Storage may be disabled. */ }
  const response = await fetcher(`/api/fuel?city=${encodeURIComponent(city || '')}`, { signal, headers: { Accept: 'application/json' } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Fuel prices could not be checked.');
  if (data.available) {
    try { localStorage.setItem(key, JSON.stringify({ value: data, cachedAt: Date.now() })); } catch { /* Cache is optional. */ }
  }
  return data;
}

export function fuelPriceForVehicle(prices, vehicleType) {
  const key = vehicleType === 'electric' ? 'electricity' : vehicleType;
  const value = prices?.prices?.[key];
  return Number.isFinite(Number(value?.amount)) && Number(value.amount) > 0 ? value : null;
}

