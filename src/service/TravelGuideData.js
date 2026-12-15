// Verified official emergency numbers by country/territory.
// Only well-known official emergency numbers are listed; unknown regions show a graceful verification prompt.
export const VERIFIED_EMERGENCY_DIRECTORY = {
  india: {
    countryName: 'India',
    police: '100 / 112',
    ambulance: '108 / 112',
    fire: '101 / 112',
    touristHelpline: '1363 (Toll-free 24x7)',
    roadside: '1033 (National Highways)',
    currency: 'INR (₹)',
    plug: 'Type C / D / M · 230V',
    language: 'Hindi, English & regional languages',
  },
  japan: {
    countryName: 'Japan',
    police: '110',
    ambulance: '119',
    fire: '119',
    touristHelpline: '050-3816-2787 (JNTO Visitor Hotline)',
    roadside: '8139 (JAF)',
    currency: 'JPY (¥)',
    plug: 'Type A / B · 100V',
    language: 'Japanese (English signage in major transit)',
  },
  china: {
    countryName: 'China',
    police: '110',
    ambulance: '120',
    fire: '119',
    touristHelpline: '12301 (National Tourism)',
    roadside: '122 (Traffic accidents)',
    currency: 'CNY (¥)',
    plug: 'Type A / C / I · 220V',
    language: 'Mandarin Chinese',
  },
  france: {
    countryName: 'France',
    police: '17 / 112',
    ambulance: '15 / 112',
    fire: '18 / 112',
    touristHelpline: '112 (EU Universal Emergency)',
    roadside: 'Verify rental assistance line',
    currency: 'EUR (€)',
    plug: 'Type C / E · 230V',
    language: 'French',
  },
  italy: {
    countryName: 'Italy',
    police: '112 / 113',
    ambulance: '118 / 112',
    fire: '115 / 112',
    touristHelpline: '112 (Universal Emergency)',
    roadside: '803 116 (ACI)',
    currency: 'EUR (€)',
    plug: 'Type C / F / L · 230V',
    language: 'Italian',
  },
  switzerland: {
    countryName: 'Switzerland',
    police: '117 / 112',
    ambulance: '144 / 112',
    fire: '118 / 112',
    touristHelpline: '112 (Universal Emergency)',
    roadside: '140 (TCS Breakdown)',
    currency: 'CHF',
    plug: 'Type C / J · 230V',
    language: 'German, French, Italian, Romansh',
  },
  'united kingdom': {
    countryName: 'United Kingdom',
    police: '999 / 112',
    ambulance: '999 / 112',
    fire: '999 / 112',
    touristHelpline: '101 (Non-emergency police)',
    roadside: 'Verify rental policy / AA / RAC',
    currency: 'GBP (£)',
    plug: 'Type G · 230V',
    language: 'English',
  },
  'united states': {
    countryName: 'United States',
    police: '911',
    ambulance: '911',
    fire: '911',
    touristHelpline: '911 / 311 (City non-emergency)',
    roadside: 'State DOT / AAA 1-800-222-4357',
    currency: 'USD ($)',
    plug: 'Type A / B · 120V',
    language: 'English',
  },
  'united arab emirates': {
    countryName: 'United Arab Emirates',
    police: '999',
    ambulance: '998',
    fire: '997',
    touristHelpline: '800-4438 (Dubai Tourist Security)',
    roadside: '999 (Police dispatch)',
    currency: 'AED',
    plug: 'Type G · 230V',
    language: 'Arabic & English',
  },
  singapore: {
    countryName: 'Singapore',
    police: '999',
    ambulance: '995',
    fire: '995',
    touristHelpline: '1800-736-2000 (STB Tourist Line)',
    roadside: 'Check insurer / EMAS',
    currency: 'SGD (S$)',
    plug: 'Type G · 230V',
    language: 'English, Mandarin, Malay, Tamil',
  },
  thailand: {
    countryName: 'Thailand',
    police: '191',
    ambulance: '1669',
    fire: '199',
    touristHelpline: '1155 (Tourist Police 24x7)',
    roadside: '1193 (Highway Police)',
    currency: 'THB (฿)',
    plug: 'Type A / B / C / O · 230V',
    language: 'Thai (English in tourist hubs)',
  },
  indonesia: {
    countryName: 'Indonesia',
    police: '110',
    ambulance: '118 / 119',
    fire: '113',
    touristHelpline: '112 (Jakarta/Bali Unified Emergency)',
    roadside: 'Verify insurer locally',
    currency: 'IDR (Rp)',
    plug: 'Type C / F · 230V',
    language: 'Indonesian (English in Bali/resorts)',
  },
};

const CITY_HINT_PATTERNS = [
  [/\b(tokyo|kyoto|osaka|sapporo|nagoya|fukuoka)\b/i, 'japan'],
  [/\b(beijing|shanghai|guangzhou|chengdu|shenzhen)\b/i, 'china'],
  [/\b(rome|milan|amalfi|venice|florence|naples)\b/i, 'italy'],
  [/\b(paris|lyon|marseille|nice)\b/i, 'france'],
  [/\b(zurich|zermatt|geneva|lucerne|interlaken)\b/i, 'switzerland'],
  [/\b(london|edinburgh|manchester|liverpool)\b/i, 'united kingdom'],
  [/\b(new york|san francisco|chicago|los angeles|miami|seattle|indiana)\b/i, 'united states'],
  [/\b(dubai|abu dhabi|sharjah)\b/i, 'united arab emirates'],
  [/\b(bangkok|phuket|chiang mai|krabi)\b/i, 'thailand'],
  [/\b(bali|denpasar|jakarta|ubud)\b/i, 'indonesia'],
  [/\b(singapore)\b/i, 'singapore'],
  [/\b(delhi|new delhi|mumbai|jaipur|indore|bhopal|goa|bengaluru|bangalore|udaipur|kochi|varanasi|hyderabad|chennai|kolkata|pune)\b/i, 'india'],
];

export function resolveCountryFacts(locationLabel = '') {
  const text = String(locationLabel || '').trim();
  if (!text) return null;

  // 1. Check full country names with word boundaries (longest first to avoid substring collisions like india/indiana)
  const countryEntries = Object.entries(VERIFIED_EMERGENCY_DIRECTORY).sort(
    (a, b) => b[0].length - a[0].length
  );
  for (const [key, entry] of countryEntries) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(text)) {
      return entry;
    }
  }
  if (/\b(uk|u\.k\.)\b/i.test(text)) return VERIFIED_EMERGENCY_DIRECTORY['united kingdom'];
  if (/\b(usa|u\.s\.a\.|u\.s\.)\b/i.test(text)) return VERIFIED_EMERGENCY_DIRECTORY['united states'];
  if (/\b(uae|u\.a\.e\.)\b/i.test(text)) return VERIFIED_EMERGENCY_DIRECTORY['united arab emirates'];

  // 2. Fallback to well-known city word boundaries (with venice checked before nice)
  for (const [pattern, countryKey] of CITY_HINT_PATTERNS) {
    if (pattern.test(text)) {
      return VERIFIED_EMERGENCY_DIRECTORY[countryKey];
    }
  }
  return null;
}

export function buildWeatherPackingList(weather = []) {
  if (!Array.isArray(weather) || !weather.length) {
    return [
      'Breathable layers suited to your arrival week forecast',
      'Comfortable walking shoes for morning and evening stops',
      'Reusable bottle and compact rain shell for sudden weather shifts',
    ];
  }
  const temps = weather.map((d) => Number(d?.max)).filter(Number.isFinite);
  const mins = weather.map((d) => Number(d?.min)).filter(Number.isFinite);
  const maxTemp = temps.length ? Math.max(...temps) : 24;
  const minTemp = mins.length ? Math.min(...mins) : 14;
  const rainy = weather.some((d) => Number(d?.rain) >= 45);
  const items = [];
  if (minTemp <= 10) items.push(`Insulated coat, thermal mid-layers & scarf (lows near ${minTemp}°C)`);
  else if (minTemp <= 17) items.push(`Light wool cardigan or evening windbreaker (evenings near ${minTemp}°C)`);
  if (maxTemp >= 28) items.push(`Linen/cotton daytime wear, UV sunglasses & sunblock (highs near ${maxTemp}°C)`);
  else items.push(`Versatile cotton shirts paired with structured trousers (highs near ${maxTemp}°C)`);
  if (rainy) items.push('Compact folding umbrella or waterproof shell (forecast shows rain risk)');
  items.push('Supportive walking shoes for multi-stop city days & cobblestone lanes');
  return items;
}
