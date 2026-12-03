const CATEGORY_RULES = {
  music: /music|concert|singer|band|dj|qawwali|live show/i,
  comedy: /comedy|stand.?up|comic|humou?r/i,
  arts: /art|culture|craft|painting|photography|gallery/i,
  exhibitions: /exhibition|expo|fair|trade show/i,
  dance: /dance|party|club|garba|dandiya|nightlife/i,
  festivals: /festival|mela|christmas|new year|holi|diwali/i,
  sports: /sport|cricket|football|marathon|badminton|tennis|race|cycling|\bodi\b|match screening/i,
  theatre: /theatre|theater|play|drama|musical|performance/i,
  workshops: /workshop|masterclass|class|training/i,
  food: /food|wine|dining|brunch|tasting|culinary|restaurant|cooking/i,
  business: /business|networking|conference|summit|meetup|seminar/i,
  family: /family|kids?|children/i,
};

const CATEGORIES = {
  music: ['music', 'concerts', 'live-music'],
  comedy: ['comedy', 'stand-up-comedy'],
  arts: ['art', 'arts', 'fine-arts'],
  exhibitions: ['exhibitions'],
  dance: ['dance', 'parties'],
  festivals: ['festivals'],
  sports: ['sports'],
  theatre: ['theatre', 'performances'],
  workshops: ['workshops'],
  food: ['food-drinks'],
  business: ['business'],
  family: ['kids', 'family'],
};

const CITY_ALIASES = {
  delhi: 'new-delhi', 'new delhi': 'new-delhi', bengaluru: 'bangalore', gurugram: 'gurgaon',
  'navi mumbai': 'navi-mumbai', 'greater noida': 'greater-noida',
};
const BMS_CITY_ALIASES = {
  delhi: 'national-capital-region-ncr', 'new delhi': 'national-capital-region-ncr',
  gurugram: 'national-capital-region-ncr', gurgaon: 'national-capital-region-ncr',
  noida: 'national-capital-region-ncr', bengaluru: 'bengaluru', bangalore: 'bengaluru',
};

function normalizeCity(value = '') {
  const raw = String(value).split(',')[0].normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const slug = raw.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return { raw, slug: CITY_ALIASES[raw] || slug, bmsSlug: BMS_CITY_ALIASES[raw] || slug };
}

function decodeHtml(value = '') {
  return String(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ').replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/\s+/g, ' ').trim();
}

function parseJsonLd(html) {
  const events = [];
  const scripts = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scripts.exec(html))) {
    try {
      const root = JSON.parse(match[1].trim().replace(/^<!--|-->$/g, ''));
      const walk = (value) => {
        if (!value) return;
        if (Array.isArray(value)) return value.forEach(walk);
        if (typeof value !== 'object') return;
        const types = Array.isArray(value['@type']) ? value['@type'] : [value['@type']];
        if (types.some((type) => /event/i.test(String(type)))) events.push(value);
        Object.values(value).forEach((child) => {
          if (child && typeof child === 'object') walk(child);
        });
      };
      walk(root);
    } catch { /* Ignore malformed or non-event structured data. */ }
  }
  return events;
}

function absoluteUrl(value, base) {
  try { return new URL(value, base).href; } catch { return ''; }
}

function eventFromStructuredData(item, baseUrl, source) {
  const schedule = item.eventSchedule || item.schedule || {};
  const rawStart = item.startDate || item.startTime || schedule.startDate || schedule.startTime;
  if (!rawStart) return null;
  const date = String(rawStart).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  const place = typeof item.location === 'string'
    ? item.location
    : item.location?.name || item.location?.address?.streetAddress || item.location?.address?.addressLocality || '';
  const offer = Array.isArray(item.offers) ? item.offers[0] : item.offers;
  const rawPrice = offer?.price;
  const price = rawPrice === undefined || rawPrice === null || rawPrice === ''
    ? ''
    : Number(rawPrice) === 0 ? 'Free' : `${offer.priceCurrency || '₹'} ${rawPrice}${offer.highPrice ? ` – ${offer.highPrice}` : ''}`;
  const rawImage = Array.isArray(item.image) ? item.image[0] : item.image;
  const imageValue = typeof rawImage === 'object' ? rawImage?.url || rawImage?.contentUrl : rawImage;
  const name = decodeHtml(item.name || item.headline || '');
  if (!name) return null;
  const categoryText = [item.eventType, item.category, item.genre, item.description].filter(Boolean).join(' ');
  const candidateUrl = absoluteUrl(item.url || item['@id'] || baseUrl, baseUrl);
  const allowedHost = source === 'AllEvents'
    ? 'allevents.in'
    : source === 'BookMyShow' ? 'bookmyshow.com' : 'district.in';
  let candidateHost = '';
  try { candidateHost = new URL(candidateUrl).hostname.toLowerCase(); } catch { /* Fall back to the provider listing page. */ }
  const url = candidateHost === allowedHost || candidateHost.endsWith(`.${allowedHost}`) ? candidateUrl : baseUrl;
  return {
    id: `${normalizeName(name)}-${date}-${source}`,
    name,
    category: classifyCategory(name, categoryText),
    date,
    time: String(rawStart).includes('T') ? String(rawStart).slice(11, 16) : 'Time TBA',
    venue: decodeHtml(place),
    description: decodeHtml(item.description || ''),
    price,
    image: absoluteUrl(imageValue || '', baseUrl),
    url,
    source,
  };
}

function classifyCategory(name = '', details = '') {
  const text = `${name} ${decodeHtml(details)}`;
  return Object.entries(CATEGORY_RULES).find(([, rule]) => rule.test(text))?.[0] || 'other';
}

async function fetchHtml(url, timeoutMs = 4200) {
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; TripSphereEvents/1.0; +https://tripspherelive.netlify.app)',
      Accept: 'text/html,application/xhtml+xml,application/ld+json;q=0.9,*/*;q=0.8',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`${new URL(url).hostname} returned ${response.status}`);
  return response.text();
}

function eventDetailLinks(html, source, baseUrl, limit = 10) {
  const pattern = /\bhref\s*=\s*["']([^"']+)["']/gi;
  const seen = new Set();
  const links = [];
  let match;
  while ((match = pattern.exec(html)) && links.length < limit) {
    const url = absoluteUrl(match[1].replace(/&amp;/g, '&'), baseUrl);
    if (!url || seen.has(url)) continue;
    let parsed;
    try { parsed = new URL(url); } catch { continue; }
    const path = parsed.pathname.toLowerCase();
    const valid = source === 'AllEvents'
      ? parsed.hostname.endsWith('allevents.in') && /\/\d{8,}\/?$/.test(path)
      : source === 'BookMyShow'
        ? parsed.hostname.endsWith('bookmyshow.com') && /\/events\/[^/]+\/et\d+/.test(path)
        : parsed.hostname.endsWith('district.in') && /^\/events\/.+-book-tickets\/?$/.test(path);
    if (!valid) continue;
    seen.add(url);
    links.push(url);
  }
  return links;
}

async function fetchProviderPage(url, source) {
  try {
    const html = await fetchHtml(url);
    const direct = parseJsonLd(html).map((item) => eventFromStructuredData(item, url, source)).filter(Boolean);
    const links = eventDetailLinks(html, source, url, source === 'AllEvents' ? 12 : 8);
    return { events: direct, links };
  } catch (error) {
    return { events: [], links: [], error: String(error?.message || error) };
  }
}

async function fetchEventDetails(urls, source, start, end) {
  const results = await Promise.all(urls.map(async (url) => {
    try {
      const html = await fetchHtml(url, 3800);
      const items = parseJsonLd(html);
      return items.map((item) => eventFromStructuredData(item, url, source)).filter(Boolean);
    } catch { return []; }
  }));
  return results.flat().filter((event) => event.date >= start && event.date <= end);
}

function monthPages(start, end, slug) {
  const [startYear, startMonth] = start.split('-').map(Number);
  const [endYear, endMonth] = end.split('-').map(Number);
  const cursor = new Date(startYear, startMonth - 1, 1, 12);
  const last = new Date(endYear, endMonth - 1, 1, 12);
  const pages = [];
  for (let count = 0; cursor <= last && count < 3; count += 1) {
    const month = cursor.toLocaleString('en', { month: 'long' }).toLowerCase();
    pages.push(`https://allevents.in/${slug}/${month}`);
    cursor.setMonth(cursor.getMonth() + 1, 1);
  }
  return [...new Set(pages)];
}

function inDateRange(event, start, end) {
  return event.date >= start && event.date <= end;
}

function normalizeName(value = '', city = '') {
  const cityPattern = city ? new RegExp(`(?:\\s*[-–,:|]\\s*|\\s+)${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i') : null;
  const trimmed = cityPattern ? decodeHtml(value).replace(cityPattern, '') : decodeHtml(value);
  return trimmed.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\b(in|at|tickets?|book now|official)\b/g, ' ')
    .replace(/\b(?:19|20)\d{2}\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

function dedupeEvents(events, city = '') {
  const seen = new Map();
  const richness = (event) => Number(Boolean(event.image)) * 4 + Number(Boolean(event.venue)) * 2
    + Number(Boolean(event.price)) + Number(Boolean(event.description));
  for (const event of events) {
    const key = `${normalizeName(event.name, city)}|${event.date}`;
    const current = seen.get(key);
    if (!current || richness(event) > richness(current)) seen.set(key, event);
  }
  return [...seen.values()].sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
}

function matchesCategory(event, category) {
  if (!category || category === 'all') return true;
  if (category === 'other') return event.category === 'other';
  return event.category === category;
}

function matchesSearch(event, query) {
  const terms = String(query || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const haystack = [event.name, event.category, event.venue, event.description, event.source].join(' ').toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) && !Number.isNaN(new Date(`${value}T12:00:00`).getTime());
}

export default async function handler(req, res) {
  const query = req.query || {};
  const { raw: cityName, slug, bmsSlug } = normalizeCity(query.city || '');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  let start = validDate(query.startDate) ? query.startDate : today;
  let end = validDate(query.endDate) ? query.endDate : start;
  if (end < start) [start, end] = [end, start];
  const category = String(query.category || 'all').toLowerCase();
  const search = String(query.search || '').trim();
  if (!slug) return res.status(400).json({ live: false, events: [], message: 'Choose a destination to see local events.' });

  const allEventsUrls = monthPages(start, end, slug);
  const bmsUrl = `https://in.bookmyshow.com/explore/events-${bmsSlug}?categories=events`;
  const districtUrl = `https://www.district.in/events/upcoming-events-in-${slug}`;
  const providerUrls = [
    ...allEventsUrls.map((url) => ({ url, source: 'AllEvents' })),
    { url: bmsUrl, source: 'BookMyShow' },
    { url: districtUrl, source: 'District' },
  ];
  const pages = await Promise.all(providerUrls.map(({ url, source }) => fetchProviderPage(url, source)));
  const details = await Promise.all(providerUrls.map((provider, index) =>
    fetchEventDetails(pages[index].links, provider.source, start, end)));
  const providers = providerUrls.map((provider, index) => ({
    name: provider.source,
    ok: !pages[index].error,
    eventsFound: pages[index].events.length + details[index].length,
  }));
  const combined = dedupeEvents([
    ...pages.flatMap((page) => page.events),
    ...details.flat(),
  ], cityName).filter((event) => inDateRange(event, start, end))
    .filter((event) => matchesCategory(event, category))
    .filter((event) => matchesSearch(event, search))
    .slice(0, 36);
  return res.status(200).json({
    live: combined.length > 0,
    events: combined,
    city: cityName,
    startDate: start,
    endDate: end,
    category,
    search,
    providers,
    updatedAt: new Date().toISOString(),
    message: combined.length ? `Showing ${combined.length} event${combined.length === 1 ? '' : 's'} from ${providers.filter((provider) => provider.eventsFound).map((provider) => provider.name).join(', ')}.` : 'No individual events with verifiable dates were returned for this city and trip window.',
  });
}

