const CATEGORY_RULES = {
  sports: /\b(sports?|cricket|football|marathon|badminton|tennis|race|cycling|odi|match screening|tournament|league)\b/i,
  workshops: /\b(workshops?|masterclass|training|bootcamp)\b/i,
  food: /\b(food|wine|dining|brunch|tasting|culinary|restaurant|cooking|street food)\b/i,
  exhibitions: /\b(exhibition|expo|fair|trade show)\b/i,
  business: /\b(business|networking|conference|summit|meetup|seminar|congress|expo)\b/i,
  family: /\b(family|kids?|children|parent.?child)\b/i,
  dance: /\b(dance|party|garba|dandiya|nightlife|club night|nightclub)\b/i,
  festivals: /\b(festival|mela|christmas|new year|holi|diwali)\b/i,
  comedy: /\b(comedy|stand.?up|comic|humou?r|open mic)\b/i,
  music: /\b(music|concert|singer|band|dj|qawwali|live show|sufi|orchestra)\b/i,
  theatre: /\b(theatre|theater|stage play|drama|musical|performance|play)\b/i,
  arts: /\b(art|arts|culture|craft|painting|photography|gallery|museum)\b/i,
};
const ALL_EVENTS_CATEGORIES = [
  'comedy', 'live-music', 'theatre', 'sports', 'exhibitions', 'festivals',
  'dance', 'workshops', 'food-drinks', 'business', 'kids', 'art', 'open-mic',
];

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
    .replace(/&nbsp;/gi, ' ').replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isInteger(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([\da-f]+);/gi, (_, code) => {
      const n = parseInt(code, 16);
      return Number.isInteger(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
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

  const address = item.location?.address;
  const place = typeof item.location === 'string'
    ? item.location
    : [item.location?.name || address?.streetAddress, address?.addressLocality, address?.addressRegion]
      .filter(Boolean).join(', ');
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
  const allowedHosts = {
    AllEvents: ['allevents.in'],
    BookMyShow: ['bookmyshow.com'],
    District: ['district.in'],
    GigsNShows: ['gigsnshows.com'],
    ThumpN: ['thumpn.com'],
  }[source] || [];
  let candidateHost = '';
  try { candidateHost = new URL(candidateUrl).hostname.toLowerCase(); } catch { /* Fall back to the provider listing page. */ }
  const url = allowedHosts.some((host) => candidateHost === host || candidateHost.endsWith(`.${host}`)) ? candidateUrl : baseUrl;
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
  // Avoid classifying venue names such as "Sporting Club" as event categories.
  // Lead with concrete activity terms, then consider the provider's description.
  const text = `${name} ${decodeHtml(details)}`;
  return Object.entries(CATEGORY_RULES).find(([, rule]) => rule.test(text))?.[0] || 'other';
}

async function fetchHtml(url, timeoutMs = 3400) {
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
        : source === 'District'
          ? parsed.hostname.endsWith('district.in') && /^\/events\/.+-book-tickets\/?$/.test(path)
          : source === 'GigsNShows'
            ? parsed.hostname.endsWith('gigsnshows.com') && /^\/shows\/[^/]+\/?$/.test(path)
            : false;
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
    const links = eventDetailLinks(html, source, url, source === 'AllEvents' ? 42 : source === 'District' ? 36 : source === 'GigsNShows' ? 48 : 18);
    return { events: direct, links };
  } catch (error) {
    return { events: [], links: [], error: String(error?.message || error) };
  }
}

async function fetchEventDetails(urls, source, start, end) {
  const capped = urls.slice(0, 12);
  const results = [];
  for (let i = 0; i < capped.length; i += 4) {
    const batch = capped.slice(i, i + 4);
    const settled = await Promise.all(
      batch.map(async (url) => {
        try {
          const html = await fetchHtml(url, 2800);
          return parseJsonLd(html)
            .map((item) => eventFromStructuredData(item, url, source))
            .filter(Boolean);
        } catch {
          return [];
        }
      })
    );
    results.push(...settled);
  }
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

function allEventsCategoryPages(start, end, slug) {
  return monthPages(start, end, slug).flatMap((page) => {
    const month = page.split('/').pop();
    return ALL_EVENTS_CATEGORIES.map((category) => `https://allevents.in/${slug}/${category}--${month}`);
  });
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

function normalizeVenue(value = '', city = '') {
  const cityPattern = city ? new RegExp(`\\b${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'ig') : null;
  return decodeHtml(value).toLowerCase()
    .replace(cityPattern || /$^/, ' ')
    .replace(/\b(?:ncr|national capital region|india)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

function dedupeEvents(events, city = '') {
  const seen = new Map();
  const richness = (event) => Number(Boolean(event.image)) * 4 + Number(Boolean(event.venue)) * 2
    + Number(Boolean(event.price)) + Number(Boolean(event.description));
  for (const event of events) {
    const eventName = normalizeName(event.name, city);
    const venue = normalizeVenue(event.venue, city);
    const occurrence = { date: event.date, time: event.time || 'Time TBA' };
    // Provider cards often disagree on venue formatting (or one omits it).
    // A matching normalized title/date from separate providers is one listing.
    const key = [...seen.entries()].find(([, current]) =>
      normalizeName(current.name, city) === eventName
      && (current.date === event.date || current.dates?.some((item) => item.date === event.date))
      && (current.source !== event.source || normalizeVenue(current.venue, city) === venue)
    )?.[0] || `${eventName}|${venue}|${event.date}`;
    const current = seen.get(key);
    if (!current) seen.set(key, { ...event, dates: [occurrence], sources: [event.source] });
    else {
      const dates = mergeEventDates([...current.dates, occurrence]);
      seen.set(key, {
        ...(richness(event) > richness(current) ? event : current),
        dates,
        sources: [...new Set([...current.sources, event.source])],
      });
    }
  }
  const series = new Map();
  for (const event of seen.values()) {
    const urlPath = (() => { try { return new URL(event.url).pathname.toLowerCase().replace(/\/$/, ''); } catch { return ''; } })();
    const venueKey = normalizeVenue(event.venue, city);
    const nameKey = normalizeName(event.name, city);
    const prior = [...series.entries()].find(([, item]) => {
      const sameName = normalizeName(item.name, city) === nameKey;
      const priorUrl = (() => { try { return new URL(item.url).pathname.toLowerCase().replace(/\/$/, ''); } catch { return ''; } })();
      return sameName && (normalizeVenue(item.venue, city) === venueKey || (urlPath && priorUrl === urlPath));
    });
    const key = prior?.[0] || `${nameKey}|${venueKey}`;
    const current = series.get(key);
    if (!current) { series.set(key, event); continue; }
    const dates = mergeEventDates([...current.dates, ...event.dates]);
    series.set(key, {
      ...(richness(event) > richness(current) ? event : current),
      dates,
      sources: [...new Set([...current.sources, ...event.sources])],
    });
  }
  return [...series.values()].map((event) => {
    const dates = [...event.dates].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    const sources = [...new Set(event.sources || [event.source])];
    return { ...event, id: `${normalizeName(event.name, city)}-${normalizeVenue(event.venue, city)}`, date: dates[0]?.date || event.date, time: dates[0]?.time || event.time, dates, sources, source: sources.join(' · ') };
  }).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
}

function mergeEventDates(dates) {
  const unique = dates.filter((item, index, all) => all.findIndex((other) => other.date === item.date && other.time === item.time) === index);
  return unique.filter((item) => item.time !== 'Time TBA' || !unique.some((other) => other.date === item.date && other.time !== 'Time TBA'));
}

function matchesCity(event, city) {
  const text = normalizeVenue(`${event.name} ${event.venue}`, '').split(' ');
  const groups = {
    delhi: ['delhi', 'gurgaon', 'gurugram', 'noida', 'ghaziabad', 'ncr'],
    'new delhi': ['delhi', 'gurgaon', 'gurugram', 'noida', 'ghaziabad', 'ncr'],
    mumbai: ['mumbai', 'thane', 'navi'],
    bengaluru: ['bengaluru', 'bangalore'],
    bangalore: ['bengaluru', 'bangalore'],
  };
  const terms = groups[city] || [city];
  return terms.some((term) => text.some((word, index) => word === term || (term === 'navi' && word === 'mumbai' && text[index - 1] === 'navi')));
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

const COUNTRY_CODE_BY_CITY = {
  tokyo: 'JP', kyoto: 'JP', osaka: 'JP', sapporo: 'JP', japan: 'JP',
  beijing: 'CN', shanghai: 'CN', guangzhou: 'CN', chengdu: 'CN', china: 'CN',
  paris: 'FR', lyon: 'FR', nice: 'FR', france: 'FR',
  rome: 'IT', milan: 'IT', venice: 'IT', amalfi: 'IT', florence: 'IT', italy: 'IT',
  zurich: 'CH', geneva: 'CH', zermatt: 'CH', lucerne: 'CH', switzerland: 'CH',
  london: 'GB', edinburgh: 'GB', manchester: 'GB', 'united kingdom': 'GB', uk: 'GB',
  'new york': 'US', 'los angeles': 'US', chicago: 'US', 'san francisco': 'US', miami: 'US',
  singapore: 'SG', bangkok: 'TH', phuket: 'TH', chiang: 'TH', thailand: 'TH',
  dubai: 'AE', 'abu dhabi': 'AE', bali: 'ID', denpasar: 'ID', jakarta: 'ID',
  delhi: 'IN', 'new delhi': 'IN', mumbai: 'IN', jaipur: 'IN', bengaluru: 'IN',
  bangalore: 'IN', goa: 'IN', hyderabad: 'IN', chennai: 'IN', kolkata: 'IN',
  pune: 'IN', indore: 'IN', bhopal: 'IN', udaipur: 'IN', kochi: 'IN', varanasi: 'IN',
};

async function fetchPublicHolidaysForWindow(fullCityQuery, cityRaw, start, end) {
  const lower = String(fullCityQuery || cityRaw || '').toLowerCase().trim();
  const orderedEntries = Object.entries(COUNTRY_CODE_BY_CITY).sort((a, b) => b[0].length - a[0].length);
  const matched = orderedEntries.find(([key]) =>
    new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower)
  );
  const code = matched?.[1] || '';
  if (!code) return [];
  const years = [...new Set([start.slice(0, 4), end.slice(0, 4)])].filter((y) => /^\d{4}$/.test(y));
  const out = [];
  for (const year of years) {
    try {
      const resp = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/${code}`, {
        signal: AbortSignal.timeout(4000),
      });
      if (!resp.ok) continue;
      const list = await resp.json();
      if (!Array.isArray(list)) continue;
      list.forEach((h) => {
        if (h?.date && h.date >= start && h.date <= end) {
          out.push({
            id: `holiday-${code}-${h.date}-${h.localName || h.name}`,
            name: h.name || h.localName,
            category: 'festivals',
            date: h.date,
            time: 'All day',
            venue: `${cityRaw} (${code} official holiday)`,
            description: h.localName && h.localName !== h.name ? `Local name: ${h.localName}. Official public observance during your trip.` : 'Official public holiday / observance on your travel dates.',
            price: 'Public Observance',
            image: '',
            url: `https://www.google.com/search?q=${encodeURIComponent(`${h.name} ${cityRaw} ${h.date}`)}`,
            source: 'Nager.Date Holidays',
          });
        }
      });
    } catch {
      // Ignore holiday timeout
    }
  }
  return out;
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
  const allEventsCategoryUrls = allEventsCategoryPages(start, end, slug);
  const bmsUrl = `https://in.bookmyshow.com/explore/events-${bmsSlug}?categories=events`;
  const districtUrl = `https://www.district.in/events/upcoming-events-in-${slug}`;
  const gigsUrl = `https://gigsnshows.com/${slug}/`;
  const thumpUrl = 'https://thumpn.com/';
  const providerUrls = [
    ...allEventsUrls.map((url) => ({ url, source: 'AllEvents', detailLimit: 24 })),
    ...allEventsCategoryUrls.slice(0, 4).map((url) => ({ url, source: 'AllEvents', detailLimit: 0 })),
    { url: bmsUrl, source: 'BookMyShow', detailLimit: 12 },
    { url: districtUrl, source: 'District', detailLimit: 16 },
    { url: gigsUrl, source: 'GigsNShows', detailLimit: 16 },
    { url: thumpUrl, source: 'ThumpN', detailLimit: 0 },
  ];
  const [pages, holidays] = await Promise.all([
    Promise.all(providerUrls.map(({ url, source }) => fetchProviderPage(url, source))),
    fetchPublicHolidaysForWindow(query.city, cityName, start, end),
  ]);
  const details = await Promise.all(providerUrls.map((provider, index) =>
    fetchEventDetails(pages[index].links.slice(0, provider.detailLimit), provider.source, start, end)));
  const providerNames = [...new Set([...providerUrls.map((provider) => provider.source), 'Nager.Date Holidays'])];
  const providers = providerNames.map((name) => {
    if (name === 'Nager.Date Holidays') return { name, ok: true, eventsFound: holidays.length };
    const indices = providerUrls.map((provider, index) => provider.source === name ? index : -1).filter((index) => index >= 0);
    const eventsFound = indices.reduce((count, index) => count + pages[index].events.length + details[index].length, 0);
    return { name, ok: indices.some((index) => !pages[index].error), eventsFound };
  });
  const scrapedEvents = [
    ...pages.flatMap((page) => page.events),
    ...details.flat(),
  ].filter((event) => inDateRange(event, start, end)).filter((event) => matchesCity(event, cityName));
  const combinedRaw = dedupeEvents([...scrapedEvents, ...holidays], cityName)
    .filter((event) => matchesCategory(event, category))
    .filter((event) => matchesSearch(event, search))
    .slice(0, 180);
  return res.status(200).json({
    live: combinedRaw.length > 0,
    events: combinedRaw,
    city: cityName,
    startDate: start,
    endDate: end,
    category,
    search,
    providers,
    updatedAt: new Date().toISOString(),
    message: combinedRaw.length
      ? `Showing ${combinedRaw.length} verified event${combinedRaw.length === 1 ? '' : 's'} & cultural highlight${combinedRaw.length === 1 ? '' : 's'} for ${cityName}.`
      : 'No ticketed event listings with verifiable dates were returned for this exact window.',
  });
}

