import axios from 'axios';

const endpoint = 'https://geocoding-api.open-meteo.com/v1/search';
const CACHE_TTL_MS = 5 * 60 * 1000;
const queryCache = new Map();

export async function searchLocations(query, { signal } = {}) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];

  const cacheKey = q.toLowerCase();
  const cached = queryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }

  try {
    const { data } = await axios.get(endpoint, {
      params: { name: q, count: 8, language: 'en', format: 'json' },
      signal,
      timeout: 5000,
    });
    const items = (data?.results || []).map((x) => ({
      label: [x.name, x.admin1, x.country].filter(Boolean).join(', '),
      city: x.name,
      country: x.country || '',
      latitude: x.latitude,
      longitude: x.longitude,
      timezone: x.timezone,
      source: 'open-meteo',
    }));
    queryCache.set(cacheKey, { items, expiresAt: Date.now() + CACHE_TTL_MS });
    return items;
  } catch (error) {
    if (error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
      throw error;
    }
    return [];
  }
}
