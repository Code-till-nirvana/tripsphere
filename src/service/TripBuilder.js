import { discoverDestinationStops, discoverHotels, isSafeTouristPlace } from '@/service/PlacesService';
import { getDestinationImage } from '@/service/ImageService';
import { generateWithGemini } from '@/service/AIModel';
import { findCuratedCityBank } from '@/service/CuratedDestinationGuide';

const BUCKET_ORDER = ['heritage', 'nature', 'market', 'scenic', 'dining', 'museum'];
const SLOT_LABELS = ['Morning', 'Afternoon', 'Evening'];

function normalizeKey(value = '') {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function classifyBucket(item) {
  if (item?.slotBucket) return item.slotBucket;
  const text = `${item?.category || ''} ${item?.name || ''}`.toLowerCase();
  if (/museum|gallery|exhibit/.test(text)) return 'museum';
  if (/park|garden|lake|river|botanical|forest|waterfall|reserve/.test(text)) return 'nature';
  if (/market|bazaar|mall|shop|souk|handicraft|street/.test(text)) return 'market';
  if (/cafe|restaurant|food|dining|tea|kitchen|bakery/.test(text)) return 'dining';
  if (/view|promenade|waterfront|sunset|bridge|pier|observation/.test(text)) return 'scenic';
  return 'heritage';
}

function uniquePlaces(items) {
  const seen = new Set();
  return items.filter((p) => {
    const key = normalizeKey(p?.name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function pickDiverseDayStops(pool, usedNames, preferredBuckets) {
  const picked = [];
  const usedBucketsToday = new Set();

  for (let slot = 0; slot < 3; slot += 1) {
    const wanted = preferredBuckets[slot];
    // 1) Try matching wanted bucket that hasn't been used in this day or trip
    let idx = pool.findIndex(
      (p) =>
        !usedNames.has(normalizeKey(p.name)) &&
        !usedBucketsToday.has(p._bucket) &&
        p._bucket === wanted
    );
    // 2) Next try ANY bucket not yet used on this same day
    if (idx === -1) {
      idx = pool.findIndex(
        (p) => !usedNames.has(normalizeKey(p.name)) && !usedBucketsToday.has(p._bucket)
      );
    }
    // 3) Last resort: any unused place at all (prefer non-museum if a museum was already picked today)
    if (idx === -1) {
      idx = pool.findIndex(
        (p) =>
          !usedNames.has(normalizeKey(p.name)) &&
          !(usedBucketsToday.has('museum') && p._bucket === 'museum')
      );
    }
    if (idx === -1) {
      idx = pool.findIndex((p) => !usedNames.has(normalizeKey(p.name)));
    }
    if (idx >= 0) {
      const chosen = pool[idx];
      usedNames.add(normalizeKey(chosen.name));
      usedBucketsToday.add(chosen._bucket);
      picked.push(chosen);
    }
  }

  return picked;
}

export async function buildLocalTrip({ location, days, origin, traveler, interests }) {
  const city = location?.city || location?.label?.split(',')[0] || 'your destination';
  const coords = location?.location || null;
  const count = Math.min(Math.max(Number(days) || 3, 1), 14);

  const [discovered, aiItinerary] = await Promise.all([
    discoverDestinationStops({ city, lat: coords?.lat, lon: coords?.lng, days: count }),
    generateWithGemini(
      `Plan a diverse ${count}-day itinerary for ${city} (${location?.label || city}) starting from ${origin?.city || 'origin'} for ${traveler || 'travellers'}. Interests: ${(interests || []).join(', ') || 'General travel'}.
Rules:
- Exactly 3 stops per day (Morning, Afternoon, Evening).
- NEVER place more than ONE museum or the same place category twice in the same day.
- Mix Heritage/Monuments, Parks/Nature, Local Markets/Shopping, Viewpoints, and Food streets.
- NEVER repeat any place across days.
Return JSON only: {"itinerary":[{"day":"Day 1","plan":[{"time":"Morning","place":"...","details":"...","category":"Heritage|Nature|Market|Culture|Viewpoint|Food","travel_time":"20 min"}]}]}`
    ).catch(() => null),
  ]);

  const curatedBank = findCuratedCityBank(city);
  const curatedPool = (curatedBank?.itinerary || []).map((item) => ({
    ...item,
    uri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name} ${city}`)}`,
    _bucket: item.slotBucket || classifyBucket(item),
  }));

  const rawPool = uniquePlaces([...curatedPool, ...discovered.filter(isSafeTouristPlace)]).map((item) => ({
    ...item,
    _bucket: classifyBucket(item),
  }));

  const curatedDistrictFallbacks = [
    { name: `${city} Heritage Old Town`, category: 'Heritage', _bucket: 'heritage' },
    { name: `${city} Botanical Park & Gardens`, category: 'Park', _bucket: 'nature' },
    { name: `${city} Central Bazaar & Artisans`, category: 'Market', _bucket: 'market' },
    { name: `${city} Sunset Waterfront Promenade`, category: 'Viewpoint', _bucket: 'scenic' },
    { name: `${city} Street Food Quarter`, category: 'Food', _bucket: 'dining' },
    { name: `${city} Civic Art & Culture Quarter`, category: 'Culture', _bucket: 'museum' },
    { name: `${city} Historic Square`, category: 'Landmark', _bucket: 'heritage' },
    { name: `${city} Riverside Greenbelt`, category: 'Nature', _bucket: 'nature' },
    { name: `${city} Artisan Market Arcade`, category: 'Shopping', _bucket: 'market' },
    { name: `${city} Panorama Overlook`, category: 'Viewpoint', _bucket: 'scenic' },
    { name: `${city} Café & Courtyard Lane`, category: 'Cafes', _bucket: 'dining' },
    { name: `${city} Monument Avenue`, category: 'Monuments', _bucket: 'heritage' },
  ].map((area) => ({
    ...area,
    lat: coords?.lat,
    lon: coords?.lng,
    uri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(area.name)}`,
  }));

  const pool = [...rawPool, ...curatedDistrictFallbacks.filter((fb) => !rawPool.some((r) => normalizeKey(r.name) === normalizeKey(fb.name)))];

  const destinationImage = await getDestinationImage(location?.label || city);
  const itinerary = [];
  const usedNames = new Set();

  const validAiDays = Array.isArray(aiItinerary?.itinerary) ? aiItinerary.itinerary : [];

  for (let day = 0; day < count; day += 1) {
    const aiDay = validAiDays[day];
    const aiPlan = Array.isArray(aiDay?.plan) ? aiDay.plan : [];

    // Prefer diverse AI plan when it passes zero-repeat & zero-2-museum-per-day checks
    const aiClean = aiPlan
      .filter((stop) => stop?.place && !usedNames.has(normalizeKey(stop.place)))
      .slice(0, 3);
    const aiMuseumCount = aiClean.filter((s) => /museum/i.test(`${s.category} ${s.place}`)).length;

    let dayPlan = [];
    if (aiClean.length === 3 && aiMuseumCount <= 1) {
      dayPlan = aiClean.map((stop, slot) => {
        usedNames.add(normalizeKey(stop.place));
        const matchedGeo = rawPool.find(
          (r) => normalizeKey(r.name) === normalizeKey(stop.place)
        );
        return {
          time: SLOT_LABELS[slot],
          place: stop.place,
          details: stop.details || `Explore ${stop.place} in ${city}.`,
          image_url: '',
          geo_coordinates: matchedGeo
            ? `${matchedGeo.lat},${matchedGeo.lon}`
            : coords
              ? `${coords.lat},${coords.lng}`
              : '',
          ticket_pricing: 'Check current local pricing',
          rating: matchedGeo?.rating || '—',
          travel_time: stop.travel_time || (slot === 0 ? '15–30 min' : '20–40 min'),
          best_time: SLOT_LABELS[slot],
          category: stop.category || 'Highlights',
          map_url:
            matchedGeo?.uri ||
            `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${stop.place} ${city}`)}`,
        };
      });
    } else {
      const preferredBuckets = [
        BUCKET_ORDER[day % BUCKET_ORDER.length],
        BUCKET_ORDER[(day + 2) % BUCKET_ORDER.length],
        BUCKET_ORDER[(day + 4) % BUCKET_ORDER.length],
      ];
      const chosenStops = pickDiverseDayStops(pool, usedNames, preferredBuckets);
      dayPlan = chosenStops.map((item, slot) => ({
        time: SLOT_LABELS[slot],
        place: item.name,
        details: `Explore ${item.name} (${item.category || item._bucket}) in ${city}.`,
        image_url: '',
        geo_coordinates:
          Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon))
            ? `${item.lat},${item.lon}`
            : '',
        ticket_pricing: 'Check current pricing',
        rating: item.rating || '—',
        travel_time: slot === 0 ? '15–30 min' : '20–40 min',
        best_time: SLOT_LABELS[slot],
        category: item.category || preferredBuckets[slot],
        map_url:
          item.uri ||
          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name} ${city}`)}`,
      }));
    }

    itinerary.push({ day: `Day ${day + 1}`, plan: dayPlan });
  }

  const discoveredHotels = await discoverHotels({
    city,
    lat: coords?.lat,
    lon: coords?.lng,
    limit: 8,
  });
  const hotelOptions = [];
  const hotelSeen = new Set();
  for (const hotel of discoveredHotels) {
    const key = normalizeKey(hotel.name);
    if (!key || hotelSeen.has(key)) continue;
    hotelSeen.add(key);
    hotelOptions.push({
      ...hotel,
      image_url: '',
      geo_coordinates: `${hotel.lat},${hotel.lon}`,
      description: 'Verified mapped accommodation listing. Confirm amenities and rates with the property.',
      amenities: [],
    });
  }

  return {
    destination_image: destinationImage || '/trip-fallback.svg',
    hotel_options: hotelOptions,
    itinerary,
    transport_summary: {
      recommended_mode: 'Compare live options',
      reason: `Compare available routes from ${origin?.city || 'your origin'} to ${city}.`,
      estimated_cost: 'Check current rates',
    },
    tips: [
      `Plan around the opening hours of the places you selected in ${city}.`,
      'Prices and event availability can change; verify before booking.',
    ],
    meta: { generatedBy: 'TripSphere diverse planner', interests: interests || [], traveler },
  };
}
