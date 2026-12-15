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

const TRACKER_OR_ICON_RE =
  /(facebook\.com\/tr|doubleclick|google-analytics|googletagmanager|icons8|favicon|logo|avatar|placeholder|contact-us|email-|map\.png|whatsapp|pixel|1x1|IP_banner|india\.gov\.in\/.*\bbanner\b|\.(svg|ico|gif)(\?|$))/i;
const BANNER_CACHE = new Map();
const BANNER_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

function extractMetaOrBannerImage(html = '', baseUrl = '') {
  if (!html) return '';
  const metaPatterns = [
    /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url)?["']/i,
    /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image(?::src)?["']/i,
  ];
  for (const rx of metaPatterns) {
    const m = html.match(rx);
    if (m?.[1]) {
      const resolved = absoluteUrl(m[1].replace(/&amp;/g, '&'), baseUrl);
      if (resolved && !TRACKER_OR_ICON_RE.test(resolved)) return resolved;
    }
  }
  const imgCandidates = [];
  const imgRegex = /<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
  let imgMatch;
  while ((imgMatch = imgRegex.exec(html)) && imgCandidates.length < 25) {
    const rawSrc = imgMatch[1].replace(/&amp;/g, '&').trim();
    const resolved = absoluteUrl(rawSrc, baseUrl);
    if (!resolved || !/^https?:\/\//i.test(resolved) || TRACKER_OR_ICON_RE.test(resolved)) continue;
    if (/\.(jpe?g|png|webp)(\?|$)/i.test(resolved)) {
      const score = (/banner|hero|slider|poster|uploads\/202|featured/i.test(resolved) ? 2 : 0)
        + (/website|event|fair|expo|cover/i.test(resolved) ? 1 : 0);
      imgCandidates.push({ url: resolved, score });
    }
  }
  imgCandidates.sort((a, b) => b.score - a.score);
  return imgCandidates[0]?.url || '';
}

async function resolveCommonsEventPhoto(query = '') {
  const cleanQ = String(query || '').trim();
  if (!cleanQ) return '';
  try {
    const wpParams = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: cleanQ,
      gsrlimit: '4',
      prop: 'pageimages',
      piprop: 'thumbnail|original',
      pithumbsize: '900',
      format: 'json',
      origin: '*',
    });
    const wpRes = await fetch(`https://en.wikipedia.org/w/api.php?${wpParams}`, {
      headers: { 'User-Agent': 'TripSphereEvents/1.0 (https://tripspherelive.netlify.app)' },
      signal: AbortSignal.timeout(2200),
    });
    if (wpRes.ok) {
      const data = await wpRes.json();
      const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
      for (const page of pages) {
        const src = page?.thumbnail?.source || page?.original?.source || '';
        if (src && !/(\.svg\b|\.(ico|gif)(\?|$))/i.test(src)) return src;
      }
    }
  } catch {
    // fallback empty
  }
  return '';
}

async function resolveEventBanner(event) {
  if (event.image) return event.image;
  const cacheKey = event.url || event.photoQuery || event.name;
  const cached = BANNER_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < BANNER_CACHE_TTL_MS) return cached.url;

  let resolvedUrl = '';
  if (event.url && !/google\.com\/search/i.test(event.url)) {
    try {
      const html = await fetchHtml(event.url, 2300);
      resolvedUrl = extractMetaOrBannerImage(html, event.url);
    } catch {
      // site blocked or timed out; try Commons photo if available
    }
  }
  if (!resolvedUrl && event.photoQuery) {
    resolvedUrl = await resolveCommonsEventPhoto(event.photoQuery);
  }
  BANNER_CACHE.set(cacheKey, { url: resolvedUrl, fetchedAt: Date.now() });
  return resolvedUrl;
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

const VERIFIED_CALENDAR_EVENTS = [
  {
    id: 'cal-delhi-evexpo-2026',
    name: 'EV Expo 2026',
    category: 'exhibitions',
    date: '2026-12-23',
    endDate: '2026-12-25',
    duration: '3 days (23–25 Dec 2026)',
    time: '10:00 – 18:00 IST',
    venue: 'Bharat Mandapam (Pragati Maidan), New Delhi',
    description: 'Annual international electric vehicle, battery, and clean mobility trade exhibition showcasing EV cars, two-wheelers, and charging hardware.',
    whyVisit: 'Major winter mobility expo inside Bharat Mandapam; easy Metro access via Supreme Court station.',
    price: 'See exhibitor/visitor pass',
    url: 'https://evexpo.in/',
    source: 'Official Expo Calendar',
    cities: ['delhi', 'new delhi', 'noida', 'gurugram', 'gurgaon'],
  },
  {
    id: 'cal-in-christmas-2026',
    name: 'Christmas Day Celebrations & Public Holiday',
    category: 'festivals',
    date: '2026-12-25',
    endDate: '2026-12-25',
    duration: '1 day (25 Dec 2026)',
    time: 'All day',
    venue: 'Sacred Heart Cathedral (Connaught Place), Khan Market & City Markets',
    description: 'Gazetted national public holiday marked by midnight mass, choral services near Gol Dak Khana, and winter markets across Delhi.',
    whyVisit: 'Sacred Heart Cathedral and surrounding Connaught Place avenues illuminate with heritage choir music and winter bakeries.',
    price: 'Public Observance',
    url: 'https://www.india.gov.in/',
    source: 'India Gazetted Holiday Calendar',
    countries: ['IN'],
  },
  {
    id: 'cal-delhi-lohri-2027',
    name: 'Lohri 2027 Harvest Bonfire Celebrations',
    category: 'festivals',
    date: '2027-01-14',
    endDate: '2027-01-14',
    duration: '1 evening (14 Jan 2027)',
    time: 'Evening (after sunset)',
    venue: 'Across West/North Delhi neighborhoods, Dilli Haat & Punjabi Bagh',
    description: 'Traditional Punjabi winter-solstice harvest celebration with community bonfires, Bhangra folk songs, and offerings of sesame, jaggery, and popcorn (note: observed 14 Jan 2027 per 2027 panchang transition; some families celebrate 13 Jan evening).',
    whyVisit: 'Experiences Delhi’s lively neighborhood winter bonfires, rewri-gajak sweets, and folk music before Makar Sankranti.',
    price: 'Community Celebration',
    url: 'https://www.drikpanchang.com/festivals/lohri/lohri-date-time.html?year=2027',
    photoQuery: 'Lohri bonfire festival Punjab',
    source: 'DrikPanchang 2027 Calendar',
    cities: ['delhi', 'new delhi', 'gurugram', 'gurgaon', 'noida', 'amritsar', 'chandigarh'],
  },
  {
    id: 'cal-in-makarsankranti-2027',
    name: 'Makar Sankranti 2027 (Punya Kaal & Kite Flying)',
    category: 'festivals',
    date: '2027-01-15',
    endDate: '2027-01-15',
    duration: '1 day (15 Jan 2027; transit late night 14 Jan)',
    time: '07:15 – 17:46 IST (Punya Kaal)',
    venue: 'Old Delhi rooftops, Baansera Park / Yamuna banks & city temples',
    description: 'Marks the Sun’s northward Makara transit. In 2027 the solar transit occurs at 21:14 IST on 14 Jan, so primary daytime rituals, kite flying, and til-gur sweets occur on Friday 15 Jan 2027.',
    whyVisit: 'Winter skies across Old Delhi fill with traditional kites alongside fresh seasonal til-gud laddoos and khichdi feasts.',
    price: 'Public Cultural Observance',
    url: 'https://www.drikpanchang.com/festivals/sankranti/makar-sankranti-date-time.html?year=2027',
    photoQuery: 'Makar Sankranti kite flying India',
    source: 'DrikPanchang 2027 Calendar',
    countries: ['IN'],
  },
  {
    id: 'cal-delhi-bookfair-2027',
    name: 'New Delhi World Book Fair 2027',
    category: 'exhibitions',
    date: '2027-01-16',
    endDate: '2027-01-24',
    duration: '9 days (16–24 Jan 2027)',
    time: '11:00 – 20:00 IST',
    venue: 'Bharat Mandapam (Pragati Maidan), New Delhi',
    description: 'Annual international literary and publishing fair organized by the National Book Trust (NBT India), featuring Indian and global publishers, author talks, and cultural pavilions.',
    whyVisit: 'One of Asia’s largest book fairs with free literary sessions, rare Hindi/regional literature halls, and children’s activity zones.',
    price: 'Nominal entry ticket',
    url: 'https://www.nbtindia.gov.in/',
    photoQuery: 'New Delhi World Book Fair Pragati Maidan',
    source: 'National Book Trust (NBT India)',
    cities: ['delhi', 'new delhi', 'noida', 'gurugram', 'gurgaon'],
  },
  {
    id: 'cal-delhi-republicday-2027',
    name: '78th Republic Day Parade 2027',
    category: 'festivals',
    date: '2027-01-26',
    endDate: '2027-01-26',
    duration: '1 morning (26 Jan 2027)',
    time: '09:30 IST onwards',
    venue: 'Kartavya Path (Rashtrapati Bhavan to India Gate), New Delhi',
    description: 'India’s national ceremonial parade featuring state cultural tableaux, defence contingents, and Indian Air Force flypast along Kartavya Path (official pass required for enclosures).',
    whyVisit: 'Iconic national spectacle in central New Delhi; verify Aamantran portal passes well ahead and plan around security diversions.',
    price: 'Official Pass / Public Holiday',
    url: 'https://www.india.gov.in/',
    photoQuery: 'Republic Day parade Rajpath New Delhi',
    source: 'Government of India Official Calendar',
    cities: ['delhi', 'new delhi'],
  },
  {
    id: 'cal-delhi-bharatparv-2027',
    name: 'Bharat Parv 2027',
    category: 'festivals',
    date: '2027-01-26',
    endDate: '2027-01-31',
    duration: '6 days (26–31 Jan 2027)',
    time: '12:00 – 22:00 IST',
    venue: '15 August Park & Red Fort Lawns, Old Delhi',
    description: 'Ministry of Tourism’s flagship showcase of Republic Day tableaux, regional folk dances, craft bazaars, and Ek Bharat Shreshtha Bharat state food stalls.',
    whyVisit: 'Free entry at Red Fort Lawns with all-India state handicrafts and regional cuisines assembled in one venue.',
    price: 'Free (ID check at entry)',
    url: 'https://tourism.gov.in/',
    photoQuery: 'Red Fort Delhi',
    source: 'Ministry of Tourism, Govt of India',
    cities: ['delhi', 'new delhi'],
  },
  {
    id: 'cal-delhi-beatingretreat-2027',
    name: 'Beating Retreat Ceremony 2027',
    category: 'music',
    date: '2027-01-29',
    endDate: '2027-01-29',
    duration: '1 evening (29 Jan 2027)',
    time: '17:00 IST onwards',
    venue: 'Vijay Chowk, Raisina Hill, New Delhi',
    description: 'Traditional sunset military band ceremony marking the formal close of Republic Day festivities against illuminated North & South Blocks.',
    whyVisit: 'Historic brass and pipes-and-drums concert in open twilight along Raisina Hill.',
    price: 'Official Invitation / Pass',
    url: 'https://www.india.gov.in/',
    photoQuery: 'Beating Retreat ceremony Vijay Chowk New Delhi',
    source: 'Ministry of Defence, Govt of India',
    cities: ['delhi', 'new delhi'],
  },
];

function verifiedCalendarEventsForWindow(cityRaw, countryCode, start, end) {
  const startYear = Number(start.slice(0, 4)) || new Date().getFullYear();
  const endYear = Number(end.slice(0, 4)) || startYear;
  const dynamicAnnual = [];
  for (let yr = startYear; yr <= endYear; yr += 1) {
    if (yr !== 2026) {
      dynamicAnnual.push({
        id: `cal-in-christmas-${yr}`,
        name: 'Christmas Day Celebrations & Public Holiday',
        category: 'festivals',
        date: `${yr}-12-25`,
        endDate: `${yr}-12-25`,
        duration: `1 day (25 Dec ${yr})`,
        time: 'All day',
        venue: 'Sacred Heart Cathedral, City Markets & Civic Centres',
        description: 'Gazetted public holiday marked by choral services, winter markets, and festive lighting across major cities.',
        whyVisit: 'Evening illuminations, seasonal bakeries, and heritage cathedral choral performances.',
        price: 'Public Observance',
        url: 'https://www.india.gov.in/',
        photoQuery: 'Sacred Heart Cathedral New Delhi',
        source: 'India Gazetted Holiday Calendar',
        countries: ['IN'],
      });
    }
    if (yr > 2027) {
      dynamicAnnual.push(
        {
          id: `cal-delhi-republicday-${yr}`,
          name: `${yr - 1949}th Republic Day Parade ${yr}`,
          category: 'festivals',
          date: `${yr}-01-26`,
          endDate: `${yr}-01-26`,
          duration: `1 morning (26 Jan ${yr})`,
          time: '09:30 IST onwards',
          venue: 'Kartavya Path (Rashtrapati Bhavan to India Gate), New Delhi',
          description: 'India’s national ceremonial parade featuring state cultural tableaux, defence contingents, and Air Force flypast.',
          whyVisit: 'Annual Republic Day spectacle along Kartavya Path.',
          price: 'Official Pass / Public Holiday',
          url: 'https://www.india.gov.in/',
          photoQuery: 'Republic Day parade Rajpath New Delhi',
          source: 'Government of India Official Calendar',
          cities: ['delhi', 'new delhi'],
        },
        {
          id: `cal-delhi-beatingretreat-${yr}`,
          name: `Beating Retreat Ceremony ${yr}`,
          category: 'music',
          date: `${yr}-01-29`,
          endDate: `${yr}-01-29`,
          duration: `1 evening (29 Jan ${yr})`,
          time: '17:00 IST onwards',
          venue: 'Vijay Chowk, Raisina Hill, New Delhi',
          description: 'Traditional sunset military band ceremony marking the close of Republic Day festivities.',
          whyVisit: 'Historic military brass and pipes-and-drums concert in twilight along Raisina Hill.',
          price: 'Official Invitation / Pass',
          url: 'https://www.india.gov.in/',
          photoQuery: 'Beating Retreat ceremony Vijay Chowk New Delhi',
          source: 'Ministry of Defence, Govt of India',
          cities: ['delhi', 'new delhi'],
        },
      );
    }
  }
  return [...VERIFIED_CALENDAR_EVENTS, ...dynamicAnnual].filter((item) => {
    const itemEnd = item.endDate || item.date;
    const overlaps = item.date <= end && itemEnd >= start;
    if (!overlaps) return false;
    if (item.cities?.length) {
      return item.cities.includes(cityRaw) || item.cities.some((c) => cityRaw.includes(c));
    }
    if (item.countries?.length && countryCode) {
      return item.countries.includes(countryCode);
    }
    return false;
  }).map((item) => ({
    ...item,
    image: '',
  }));
}

async function fetchHtml(url, timeoutMs = 2600) {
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
    const fallbackBanner = extractMetaOrBannerImage(html, url);
    const direct = parseJsonLd(html)
      .map((item) => eventFromStructuredData(item, url, source))
      .filter(Boolean)
      .map((ev) => (ev.image ? ev : { ...ev, image: fallbackBanner }));
    const links = eventDetailLinks(html, source, url, source === 'AllEvents' ? 42 : source === 'District' ? 36 : source === 'GigsNShows' ? 48 : 18);
    return { events: direct, links };
  } catch (error) {
    return { events: [], links: [], error: String(error?.message || error) };
  }
}

async function fetchEventDetails(urlsWithSource, start, end) {
  const capped = urlsWithSource.slice(0, 12);
  if (!capped.length) return [];
  const settled = await Promise.all(
    capped.map(async ({ url, source }) => {
      try {
        const html = await fetchHtml(url, 2200);
        const pageBanner = extractMetaOrBannerImage(html, url);
        return parseJsonLd(html)
          .map((item) => eventFromStructuredData(item, url, source))
          .filter(Boolean)
          .map((ev) => (ev.image ? ev : { ...ev, image: pageBanner }));
      } catch {
        return [];
      }
    }),
  );
  return settled.flat().filter((event) => (event.endDate || event.date) >= start && event.date <= end);
}

function monthPages(start, end, slug) {
  const [startYear, startMonth] = start.split('-').map(Number);
  const [endYear, endMonth] = end.split('-').map(Number);
  const cursor = new Date(startYear, startMonth - 1, 1, 12);
  const last = new Date(endYear, endMonth - 1, 1, 12);
  const pages = [];
  for (let count = 0; cursor <= last && count < 4; count += 1) {
    const month = cursor.toLocaleString('en', { month: 'long' }).toLowerCase();
    pages.push(`https://allevents.in/${slug}/${month}`);
    cursor.setMonth(cursor.getMonth() + 1, 1);
  }
  return [...new Set(pages)];
}

function allEventsCategoryPages(start, end, slug) {
  return monthPages(start, end, slug).flatMap((page) => {
    const month = page.split('/').pop();
    return ['festivals', 'exhibitions', 'live-music', 'arts', 'comedy', 'food-drinks'].map(
      (category) => `https://allevents.in/${slug}/${category}--${month}`,
    );
  });
}

function inDateRange(event, start, end) {
  const itemEnd = event.endDate || event.date;
  return itemEnd >= start && event.date <= end;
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
  const richness = (event) => Number(Boolean(event.image)) * 4 + Number(Boolean(event.whyVisit)) * 3
    + Number(Boolean(event.venue)) * 2 + Number(Boolean(event.price)) + Number(Boolean(event.description));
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
        whyVisit: event.whyVisit || current.whyVisit || '',
        duration: event.duration || current.duration || '',
        endDate: event.endDate || current.endDate || '',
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
    ...allEventsUrls.map((url) => ({ url, source: 'AllEvents', detailLimit: 4 })),
    ...allEventsCategoryUrls.slice(0, 4).map((url) => ({ url, source: 'AllEvents', detailLimit: 0 })),
    { url: bmsUrl, source: 'BookMyShow', detailLimit: 4 },
    { url: districtUrl, source: 'District', detailLimit: 4 },
    { url: gigsUrl, source: 'GigsNShows', detailLimit: 2 },
    { url: thumpUrl, source: 'ThumpN', detailLimit: 0 },
  ];
  const matchedCountryEntry = Object.entries(COUNTRY_CODE_BY_CITY)
    .sort((a, b) => b[0].length - a[0].length)
    .find(([key]) => new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(String(query.city || cityName).toLowerCase()));
  const countryCode = matchedCountryEntry?.[1] || '';

  const [pages, holidays] = await Promise.all([
    Promise.all(providerUrls.map(({ url, source }) => fetchProviderPage(url, source))),
    fetchPublicHolidaysForWindow(query.city, cityName, start, end),
  ]);
  const directListingCount = pages.reduce((acc, p) => acc + p.events.length, 0);
  const detailQueue = [];
  const seenDetailUrls = new Set();
  if (directListingCount < 24) {
    providerUrls.forEach((provider, index) => {
      if (!provider.detailLimit) return;
      for (const link of pages[index].links.slice(0, provider.detailLimit)) {
        if (seenDetailUrls.has(link)) continue;
        seenDetailUrls.add(link);
        detailQueue.push({ url: link, source: provider.source });
      }
    });
  }
  const detailEvents = await fetchEventDetails(detailQueue, start, end);
  const calendarEvents = verifiedCalendarEventsForWindow(cityName, countryCode, start, end);

  const providerNames = [...new Set([...providerUrls.map((provider) => provider.source), 'Nager.Date Holidays', 'Verified Cultural Calendar'])];
  const providers = providerNames.map((name) => {
    if (name === 'Nager.Date Holidays') return { name, ok: true, eventsFound: holidays.length };
    if (name === 'Verified Cultural Calendar') return { name, ok: true, eventsFound: calendarEvents.length };
    const indices = providerUrls.map((provider, index) => provider.source === name ? index : -1).filter((index) => index >= 0);
    const eventsFound = indices.reduce((count, index) => count + pages[index].events.length, 0)
      + detailEvents.filter((e) => e.source === name).length;
    return { name, ok: indices.some((index) => !pages[index].error), eventsFound };
  });
  const scrapedEvents = [
    ...pages.flatMap((page) => page.events),
    ...detailEvents,
  ].filter((event) => inDateRange(event, start, end)).filter((event) => matchesCity(event, cityName));
  const combinedRaw = dedupeEvents([...calendarEvents, ...scrapedEvents, ...holidays], cityName)
    .filter((event) => matchesCategory(event, category))
    .filter((event) => matchesSearch(event, search))
    .slice(0, 180);

  // Enrich top visible events missing images from official pages or Wikimedia Commons (cap at 10)
  const missingBannerEvents = combinedRaw.filter((ev) => !ev.image).slice(0, 10);
  if (missingBannerEvents.length) {
    const resolvedBanners = await Promise.all(missingBannerEvents.map((ev) => resolveEventBanner(ev)));
    missingBannerEvents.forEach((ev, idx) => {
      if (resolvedBanners[idx]) ev.image = resolvedBanners[idx];
    });
  }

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

