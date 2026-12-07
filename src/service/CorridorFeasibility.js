const ISLAND_COUNTRIES = new Set([
  'japan',
  'jp',
  'indonesia',
  'id',
  'singapore',
  'sg',
  'united kingdom',
  'uk',
  'gb',
  'ireland',
  'ie',
  'australia',
  'au',
  'new zealand',
  'nz',
  'sri lanka',
  'lk',
  'maldives',
  'mv',
  'philippines',
  'ph',
  'taiwan',
  'tw',
  'iceland',
  'is',
  'madagascar',
  'mg',
]);

const EUROPE_COUNTRIES = new Set([
  'france', 'fr', 'italy', 'it', 'switzerland', 'ch', 'germany', 'de',
  'spain', 'es', 'portugal', 'pt', 'austria', 'at', 'netherlands', 'nl',
  'belgium', 'be', 'czechia', 'cz', 'poland', 'pl', 'greece', 'gr',
  'hungary', 'hu', 'sweden', 'se', 'norway', 'no', 'denmark', 'dk',
]);

const AMERICAS_COUNTRIES = new Set([
  'united states', 'usa', 'us', 'canada', 'ca', 'mexico', 'mx',
  'brazil', 'br', 'argentina', 'ar', 'chile', 'cl', 'peru', 'pe',
]);

const COUNTRY_ALIASES = {
  uk: 'united kingdom',
  gb: 'united kingdom',
  england: 'united kingdom',
  scotland: 'united kingdom',
  us: 'united states',
  usa: 'united states',
  'united states of america': 'united states',
  uae: 'united arab emirates',
  ae: 'united arab emirates',
  in: 'india',
  jp: 'japan',
  cn: 'china',
  fr: 'france',
  it: 'italy',
  ch: 'switzerland',
  sg: 'singapore',
  th: 'thailand',
  id: 'indonesia',
};

function normCountry(place) {
  if (!place) return '';
  let raw = '';
  if (typeof place === 'string') {
    const parts = place.split(',').map((s) => s.trim()).filter(Boolean);
    raw = parts.at(-1) || '';
  } else if (place.country) {
    raw = String(place.country).trim();
  } else if (place.label) {
    const parts = String(place.label).split(',').map((s) => s.trim()).filter(Boolean);
    raw = parts.at(-1) || '';
  } else if (place.id && /^[a-z]{2}$/i.test(String(place.id).trim())) {
    raw = String(place.id).trim();
  }
  const key = raw.toLowerCase();
  return COUNTRY_ALIASES[key] || key;
}

function getCoords(place) {
  if (!place) return null;
  const lat = Number(place.lat ?? place.location?.lat ?? place.latitude);
  const lng = Number(place.lng ?? place.location?.lng ?? place.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

export function haversineDistanceKm(a, b) {
  const ca = getCoords(a);
  const cb = getCoords(b);
  if (!ca || !cb) return null;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(cb.lat - ca.lat);
  const dLng = toRad(cb.lng - ca.lng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(ca.lat)) * Math.cos(toRad(cb.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)));
}

export function assessCorridorFeasibility(origin, destination) {
  const originCountry = normCountry(origin);
  const destCountry = normCountry(destination);
  const km = haversineDistanceKm(origin, destination);

  if (!originCountry || !destCountry) {
    return {
      isInternational: false,
      flightOnly: false,
      feasibleModes: ['car', 'bus', 'train', 'flight'],
      summary: 'Domestic flights, rail, bus & road options available',
      reason: '',
      distanceKm: km,
    };
  }

  const sameCountry =
    originCountry === destCountry ||
    (originCountry === 'india' && destCountry === 'india');

  if (sameCountry) {
    const tooFarForBusOrCar = km != null && km > 2400;
    return {
      isInternational: false,
      flightOnly: false,
      feasibleModes: tooFarForBusOrCar ? ['train', 'flight'] : ['car', 'bus', 'train', 'flight'],
      summary: tooFarForBusOrCar
        ? 'Long-distance domestic · Flight & Express Rail recommended'
        : 'Domestic Corridor · Flights, Rail, Bus & Private Car feasible',
      reason: tooFarForBusOrCar ? 'Route exceeds realistic single-leg bus or car range.' : '',
      distanceKm: km,
    };
  }

  // International cases:
  const bothEurope = EUROPE_COUNTRIES.has(originCountry) && EUROPE_COUNTRIES.has(destCountry);
  const bothAmericas = AMERICAS_COUNTRIES.has(originCountry) && AMERICAS_COUNTRIES.has(destCountry);
  const eitherIsland =
    ISLAND_COUNTRIES.has(originCountry) || ISLAND_COUNTRIES.has(destCountry);

  // Neighboring Schengen / Euro overland short-haul
  if (bothEurope && !eitherIsland && (km == null || km <= 1450)) {
    return {
      isInternational: true,
      flightOnly: false,
      feasibleModes: ['flight', 'train', 'bus', 'car'],
      summary: 'Cross-border European Corridor · Flight, High-Speed Rail & Road feasible',
      reason: 'Short-haul continental European route supports rail and highway crossings alongside flights.',
      distanceKm: km,
    };
  }

  // Island separations, different continents, or long international distances (>1450km)
  // e.g. India -> Tokyo, India -> China, India -> Dubai, USA -> Europe
  if (eitherIsland || !bothAmericas || km == null || km > 1450) {
    return {
      isInternational: true,
      flightOnly: true,
      feasibleModes: ['flight'],
      summary: 'International Air Corridor · Flights primary + local rail/cab at arrival',
      reason:
        'Cross-border oceanic or mountain geography makes overland bus, train, or car travel impractical for this leg.',
      distanceKm: km,
    };
  }

  return {
    isInternational: true,
    flightOnly: false,
    feasibleModes: ['flight', 'car', 'bus'],
    summary: 'Cross-border Corridor · Flight & Overland highway feasible',
    reason: '',
    distanceKm: km,
  };
}
