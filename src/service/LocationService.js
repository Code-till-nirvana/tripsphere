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
    const parts = q.split(',').map((part) => part.trim()).filter(Boolean);
    const primaryQuery = parts[0] || q;
    const qualifiers = parts.slice(1).map((part) => part.toLowerCase());

    const fetchGeocode = async (nameQuery) => {
      const { data } = await axios.get(endpoint, {
        params: { name: nameQuery, count: 10, language: 'en', format: 'json' },
        signal,
        timeout: 5000,
      });
      return Array.isArray(data?.results) ? data.results : [];
    };

    let rawResults = [];
    if (parts.length > 1) {
      rawResults = await fetchGeocode(primaryQuery);
    } else {
      rawResults = await fetchGeocode(q);
      if (!rawResults.length && primaryQuery !== q) {
        rawResults = await fetchGeocode(primaryQuery);
      }
    }

    const scoredResults = qualifiers.length
      ? [...rawResults].sort((a, b) => {
          const hayA = [a.name, a.admin1, a.admin2, a.country].filter(Boolean).join(' ').toLowerCase();
          const hayB = [b.name, b.admin1, b.admin2, b.country].filter(Boolean).join(' ').toLowerCase();
          const scoreA = qualifiers.reduce((acc, term) => acc + (hayA.includes(term) ? 1 : 0), 0);
          const scoreB = qualifiers.reduce((acc, term) => acc + (hayB.includes(term) ? 1 : 0), 0);
          return scoreB - scoreA;
        })
      : rawResults;

    const items = scoredResults.slice(0, 8).map((x) => ({
      label: [x.name, x.admin1, x.country].filter(Boolean).join(', '),
      city: x.name,
      admin1: x.admin1 || '',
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
