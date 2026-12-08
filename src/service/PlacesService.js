import axios from 'axios';

const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

const discoveryCache = new Map();
const DISCOVERY_CACHE_MS = 10 * 60 * 1000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PLACEHOLDER_NAME = /^(hotel\s*\d+|test|demo|sample|unknown|unnamed|null|none|na|n\/a|home|house|building|shop|store|office|\d+)$/i;
const JUNK_PLACE_WORDS = /\b(composites|industries|industrial|pvt\.?\s*ltd|private\s+limited|llp|enterprises|logistics|warehouse|factory|manufacturing|workshop|clinic|hospital|diagnostic|pathology|pharmacy|petrol|diesel|cng\s*pump|atm|hardware|cement|steels?|traders?|coaching|tuition)\b/i;
const UNSAFE_OR_NON_TOURIST_WORDS = /\b(red[\s-]?light|brothel|escort|prostitut|strip\s*club|erotic|gb\s*road|kamathipura|sonagachi|budhwar\s*peth|slum|shanty|ghetto|burglar|crime|prison|jail|detention|police\s*station|courthouse|cemetery|graveyard|crematorium|mortuary|landfill|sewage|slaughter\s*house)\b/i;
const FOOD_ONLY_FOR_HOTEL = /\b(biryani|dhaba|tiffin|bakery|sweets|namkeen|juice|tea\s*stall|pan\s*shop|salon|barber)\b/i;
const HOTEL_WORDS = /\b(hotel|resort|inn|lodge|palace|suites|stay|residency|hostel|guest\s*house|motel|villa)\b/i;

export function isSafeTouristPlace(item = {}) {
  const combined = `${item?.name || ''} ${item?.address || ''} ${item?.category || ''}`;
  return !UNSAFE_OR_NON_TOURIST_WORDS.test(combined);
}

export function isValidPlaceName(name = '', kind = 'place') {
  const cleanName = String(name || '').trim();
  if (cleanName.length < 3 || PLACEHOLDER_NAME.test(cleanName)) return false;
  if (!/[a-zA-Z]/.test(cleanName)) return false;
  if (JUNK_PLACE_WORDS.test(cleanName) || UNSAFE_OR_NON_TOURIST_WORDS.test(cleanName)) return false;
  if (kind === 'hotel' && FOOD_ONLY_FOR_HOTEL.test(cleanName) && !HOTEL_WORDS.test(cleanName)) return false;
  return true;
}

function unique(items) {
  const seen = new Set();
  return items.filter((item) => {
    const key = String(item.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function nominatimQueryFor(category, city) {
  const key = String(category || '').toLowerCase();
  if (key.includes('cafe')) return `cafes in ${city}`;
  if (key.includes('food') || key.includes('restaurant')) return `restaurants in ${city}`;
  if (key.includes('shop')) return `shopping mall market in ${city}`;
  if (key.includes('park') || key.includes('garden')) return `parks gardens in ${city}`;
  if (key.includes('historic')) return `fort palace monument in ${city}`;
  if (key.includes('museum')) return `museum in ${city}`;
  if (key.includes('viewpoint')) return `viewpoint in ${city}`;
  return `tourist attractions monuments in ${city}`;
}

export async function discoverPlaces({ city, lat, lon, category = 'tourist attractions', limit = 12 }) {
  const safeCity = String(city || '').split(',')[0].trim();
  if (!safeCity && (!lat || !lon)) return [];

  const key = String(category).toLowerCase();
  const cLat = Number(lat);
  const cLon = Number(lon);
  const hasCoords = Number.isFinite(cLat) && Number.isFinite(cLon) && !(cLat === 0 && cLon === 0);
  const cacheKey = `${safeCity.toLowerCase()}|${hasCoords ? cLat.toFixed(2) : ''}|${hasCoords ? cLon.toFixed(2) : ''}|${key}|${limit}`;
  const cached = discoveryCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < DISCOVERY_CACHE_MS) {
    return cached.rows;
  }

  const tagMap = {
    attractions: '(node["tourism"~"^(attraction|museum|gallery|viewpoint|theme_park|zoo|aquarium)$"]({around});way["tourism"~"^(attraction|museum|gallery|viewpoint|theme_park|zoo|aquarium)$"]({around});relation["tourism"~"^(attraction|museum|gallery|viewpoint|theme_park|zoo|aquarium)$"]({around});node["historic"~"^(monument|memorial|fort|palace|castle|ruins|archaeological_site|heritage)$"]({around});way["historic"~"^(monument|memorial|fort|palace|castle|ruins|archaeological_site|heritage)$"]({around});)',
    historic: '(node["historic"~"^(monument|memorial|fort|palace|castle|ruins|archaeological_site|heritage)$"]({around});way["historic"~"^(monument|memorial|fort|palace|castle|ruins|archaeological_site|heritage)$"]({around});)',
    museums: '(node["tourism"~"^(museum|gallery)$"]({around});way["tourism"~"^(museum|gallery)$"]({around});)',
    viewpoints: '(node["tourism"="viewpoint"]({around});way["tourism"="viewpoint"]({around});)',
    food: '(node["amenity"="restaurant"]({around});way["amenity"="restaurant"]({around});node["amenity"="fast_food"]({around});)',
    cafes: '(node["amenity"="cafe"]({around});way["amenity"="cafe"]({around});node["shop"="bakery"]({around});)',
    shopping: '(node["shop"~"^(mall|department_store|clothes|jewelry|gift|books|handicraft|supermarket)$"]({around});way["shop"~"^(mall|department_store|clothes|jewelry|gift|books|handicraft|supermarket)$"]({around});node["amenity"="marketplace"]({around});way["amenity"="marketplace"]({around});)',
    parks: '(node["leisure"~"^(park|garden|nature_reserve)$"]({around});way["leisure"~"^(park|garden|nature_reserve)$"]({around});)',
  };

  const template = Object.entries(tagMap).find(([k]) => key.includes(k))?.[1];
  if (template && hasCoords) {
    const radius = Math.min(12000, Math.max(5000, limit * 800));
    const around = `around:${radius},${cLat},${cLon}`;
    const query = `[out:json][timeout:14];${template.replaceAll('{around}', around)}out center tags;`;
    for (const endpoint of OVERPASS_ENDPOINTS) {
      try {
        const { data } = await axios.post(endpoint, query, {
          headers: { 'Content-Type': 'text/plain', Accept: 'application/json' },
          timeout: 15000,
        });
        const rows = (data?.elements || [])
          .map((e) => {
            const tags = e.tags || {};
            const name = tags['name:en'] || tags.name || tags.brand || tags.operator;
            const eLat = e.lat ?? e.center?.lat;
            const eLon = e.lon ?? e.center?.lon;
            return {
              id: String(e.id),
              name,
              address: [tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'], tags['addr:city'] || safeCity].filter(Boolean).join(', '),
              lat: eLat,
              lon: eLon,
              category: tags.amenity || tags.tourism || tags.historic || tags.leisure || tags.shop || category,
              image_url: tags.image || '',
              website: tags.website || tags['contact:website'] || '',
              rating: null,
              uri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([name, safeCity].filter(Boolean).join(' '))}`,
            };
          })
          .filter((x) => isValidPlaceName(x.name, key) && isSafeTouristPlace(x) && Number.isFinite(x.lat) && Number.isFinite(x.lon));
        if (rows.length) {
          const result = unique(rows).slice(0, limit);
          discoveryCache.set(cacheKey, { rows: result, cachedAt: Date.now() });
          return result;
        }
      } catch {
        /* Try next Overpass mirror */
      }
    }
  }

  await sleep(250);
  try {
    const q = nominatimQueryFor(category, safeCity);
    const { data } = await axios.get(NOMINATIM, {
      params: { q, format: 'jsonv2', limit: Math.max(limit, 12), addressdetails: 1 },
      headers: { Accept: 'application/json' },
      timeout: 12000,
    });
    const result = unique(
      (data || [])
        .map((x) => ({
          id: x.place_id,
          name: x.name || x.display_name?.split(',')[0] || '',
          address: x.display_name || safeCity,
          lat: Number(x.lat),
          lon: Number(x.lon),
          category,
          rating: null,
          uri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.display_name || '')}`,
        }))
        .filter((x) => isValidPlaceName(x.name, key) && Number.isFinite(x.lat) && Number.isFinite(x.lon))
    ).slice(0, limit);
    if (result.length) discoveryCache.set(cacheKey, { rows: result, cachedAt: Date.now() });
    return result;
  } catch {
    return [];
  }
}

const BUCKET_MAP = {
  historic: 'heritage',
  viewpoints: 'scenic',
  parks: 'nature',
  shopping: 'market',
  museums: 'museum',
  cafes: 'dining',
  food: 'dining',
};

export async function discoverDestinationStops({ city, lat, lon, days = 3 }) {
  const categories = ['historic', 'parks', 'viewpoints', 'shopping', 'museums', 'food'];
  const perCategoryLimit = Math.max(4, Math.ceil(days * 1.5));
  const settled = await Promise.all(
    categories.map(async (cat) => {
      const found = await discoverPlaces({ city, lat, lon, category: cat, limit: perCategoryLimit });
      return found.map((item) => ({
        ...item,
        slotBucket: BUCKET_MAP[cat] || cat,
      }));
    })
  );

  // Interleave round-robin across buckets so consecutive stops always vary by category
  const interleaved = [];
  const maxLen = Math.max(0, ...settled.map((arr) => arr.length));
  for (let i = 0; i < maxLen; i += 1) {
    for (const group of settled) {
      if (group[i]) interleaved.push(group[i]);
    }
  }
  return unique(interleaved).slice(0, Math.max(days * 5, 15));
}

export async function discoverHotels({ city, lat, lon, limit = 8 }) {
  const safeCity = String(city || '').split(',')[0].trim();
  if (!safeCity && (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon)))) return [];

  let centerLat = Number(lat);
  let centerLon = Number(lon);
  let hasCenter = Number.isFinite(centerLat) && Number.isFinite(centerLon) && !(centerLat === 0 && centerLon === 0);

  if (!hasCenter && safeCity) {
    try {
      const { data } = await axios.get(NOMINATIM, {
        params: { q: safeCity, format: 'jsonv2', limit: 1, addressdetails: 1 },
        headers: { Accept: 'application/json' },
        timeout: 12000,
      });
      if (data?.[0]) {
        centerLat = Number(data[0].lat);
        centerLon = Number(data[0].lon);
        hasCenter = Number.isFinite(centerLat) && Number.isFinite(centerLon);
      }
    } catch { /* try city-name discovery below */ }
  }

  const normalize = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const seen = new Set();
  const rows = [];
  const add = (item) => {
    const name = String(item?.name || '').trim();
    const key = normalize(name);
    const latitude = Number(item?.lat);
    const longitude = Number(item?.lon);
    if (!isValidPlaceName(name, 'hotel') || !key || seen.has(key) || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    seen.add(key);
    const address = item.address || safeCity;
    rows.push({
      id: item.id || `hotel-${key}`,
      name,
      address,
      lat: latitude,
      lon: longitude,
      rating: item.rating || null,
      price: null,
      image_url: item.image_url || '',
      map_url: item.map_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([name, address].filter(Boolean).join(', '))}`,
      source: item.source || 'OpenStreetMap',
    });
  };

  const overpassQuery = hasCenter
    ? `[out:json][timeout:25];(nwr(around:25000,${centerLat},${centerLon})["tourism"~"^(hotel|guest_house|hostel|motel|apartment)$"];nwr(around:25000,${centerLat},${centerLon})["building"="hotel"];);out center tags;`
    : '';

  if (overpassQuery) {
    for (const endpoint of OVERPASS_ENDPOINTS) {
      try {
        const { data } = await axios.post(endpoint, overpassQuery, {
          headers: { 'Content-Type': 'text/plain', Accept: 'application/json' },
          timeout: 28000,
        });
        (data?.elements || []).forEach((element) => {
          const tags = element.tags || {};
          const name = tags['name:en'] || tags.name || tags.brand || tags.operator;
          const latitude = element.lat ?? element.center?.lat;
          const longitude = element.lon ?? element.center?.lon;
          const address = [
            tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'],
            tags['addr:city'] || safeCity,
          ].filter(Boolean).join(', ');
          add({
            id: `osm-${element.type}-${element.id}`,
            name,
            lat: latitude,
            lon: longitude,
            address,
            image_url: tags.image || '',
            source: 'OpenStreetMap',
          });
        });
        if (rows.length >= 3) break;
      } catch { /* move to another public Overpass instance */ }
    }
  }

  if (rows.length < 3 && safeCity) {
    for (const searchTerm of [`hotels in ${safeCity}`, `guest houses in ${safeCity}`]) {
      try {
        const { data } = await axios.get(NOMINATIM, {
          params: { q: searchTerm, format: 'jsonv2', limit: 12, addressdetails: 1, extratags: 1 },
          headers: { Accept: 'application/json' },
          timeout: 14000,
        });
        (data || []).forEach((place) => {
          const tags = place.extratags || {};
          const type = `${place.type || ''} ${place.class || ''} ${tags.tourism || ''}`.toLowerCase();
          if (!/hotel|guest_house|hostel|motel|apartment|accommodation/.test(type)) return;
          add({
            id: `nominatim-${place.place_id}`,
            name: place.name || place.namedetails?.name || place.display_name?.split(',')[0],
            address: place.display_name || safeCity,
            lat: place.lat,
            lon: place.lon,
            source: 'OpenStreetMap',
          });
        });
        if (rows.length >= 3) break;
      } catch { /* retain any valid results from Overpass */ }
    }
  }

  return rows.sort((a, b) => {
    if (!hasCenter) return a.name.localeCompare(b.name);
    const da = Math.hypot(a.lat - centerLat, a.lon - centerLon);
    const db = Math.hypot(b.lat - centerLat, b.lon - centerLon);
    return da - db;
  }).slice(0, limit);
}
