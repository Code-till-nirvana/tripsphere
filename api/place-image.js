const BLOCKED_DOMAINS =
  /(shutterstock|istockphoto|alamy|dreamstime|123rf|gettyimages|depositphotos|vecteezy|freepik|lookaside\.fbsbx|lookaside\.instagram|fbcdn\.net|pinimg\.com\/75x|mpanchang|drikpanchang|prokerala|astro|oyorooms|makemytrip|goibibo|alphacoders|wallhaven|wallpaper|twimg\.com\/profile_images|wikimedia\.org\/wikipedia\/commons\/thumb\/[^/]+\/[^/]+\/\d{1,2}px)/i;
const BAD_EXT = /(\.svg\b|\.(ico|gif)(\?|$))/i;
const REJECT_TEXT =
  /\b(logo|icon|map|chart|diagram|vector|clipart|banner|poster|festival|panchang|calendar|horoscope|avatar|placeholder|flag|coat of arms|wallpaper|anime|symbol|emblem|buddhis|monk|minister|parliament|speech|conference|ashtamangala|calligraphy|kanji)\b/i;
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'from', 'with', 'near', 'of', 'in', 'at', 'a', 'an', 'hotel', 'hotels', 'resort', 'resorts', 'inn', 'new', 'city', 'palace', 'grand', 'plaza', 'suites',
]);

const cache = new Map();
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

const HEADERS = {
  'User-Agent': 'TripSphereImages/1.0 (https://tripspherelive.netlify.app/)',
  Accept: 'application/json',
};

function cleanTokens(text = '') {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function distinctiveQueryTokens(query = '', city = '') {
  const citySet = new Set(cleanTokens(city));
  const qTokens = cleanTokens(query).filter((t) => !citySet.has(t));
  return qTokens.length ? qTokens : cleanTokens(query);
}

function sharesKeywords(text = '', coreTokens = [], minRequired) {
  if (!coreTokens.length) return true;
  const hay = new Set(cleanTokens(text));
  const matches = coreTokens.filter((token) => hay.has(token)).length;
  const needed = minRequired ?? (coreTokens.length >= 2 ? Math.min(2, coreTokens.length) : 1);
  return matches >= needed;
}

async function fetchWikipediaCandidates(query, coreTokens, cityTokens = []) {
  try {
    const params = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: query,
      gsrlimit: '6',
      prop: 'pageimages|info|extracts',
      inprop: 'url',
      piprop: 'original|thumbnail',
      pithumbsize: '960',
      exintro: '1',
      explaintext: '1',
      exsentences: '2',
      format: 'json',
      origin: '*',
    });
    const res = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, {
      headers: HEADERS,
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
    const out = [];
    for (const page of pages) {
      const title = page.title || '';
      const extract = page.extract || '';
      const imgUrl = page.thumbnail?.source || page.original?.source || '';
      if (!imgUrl || BAD_EXT.test(imgUrl) || BLOCKED_DOMAINS.test(imgUrl)) continue;
      if (REJECT_TEXT.test(`${title} ${imgUrl}`) || !sharesKeywords(title, coreTokens)) continue;
      if (coreTokens.length <= 1 && (!cityTokens.length || !sharesKeywords(`${title} ${extract}`, cityTokens, 1))) {
        continue;
      }
      out.push({
        url: imgUrl,
        sourceUrl: page.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`,
        creator: 'Wikipedia / Wikimedia Commons',
        license: 'Wikimedia Commons / PageImage',
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchCommonsCandidates(query, coreTokens, cityTokens = []) {
  try {
    const params = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: query,
      gsrnamespace: '6',
      gsrlimit: '10',
      prop: 'imageinfo',
      iiprop: 'url|size|mime|extmetadata',
      iiurlwidth: '960',
      format: 'json',
      origin: '*',
    });
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
      headers: HEADERS,
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});
    const out = [];
    for (const page of pages) {
      const info = page?.imageinfo?.[0];
      const title = String(page?.title || '').replace(/^File:/i, '');
      const desc = String(info?.extmetadata?.ImageDescription?.value || '').replace(/<[^>]*>/g, ' ');
      if (!info?.thumburl || !/^image\/(jpeg|png|webp)$/i.test(info.mime || '')) continue;
      if (BAD_EXT.test(info.thumburl) || BLOCKED_DOMAINS.test(info.thumburl)) continue;
      if (Number(info.width || 0) < 420 || Number(info.height || 0) < 260) continue;
      if (REJECT_TEXT.test(`${title} ${desc}`) || !sharesKeywords(`${title} ${desc}`, coreTokens)) continue;
      if (coreTokens.length <= 1 && (!cityTokens.length || !sharesKeywords(`${title} ${desc}`, cityTokens, 1))) {
        continue;
      }
      out.push({
        url: info.thumburl,
        sourceUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent((page.title || '').replaceAll(' ', '_'))}`,
        creator: String(info?.extmetadata?.Artist?.value || 'Wikimedia Commons').replace(/<[^>]*>/g, '').trim() || 'Wikimedia Commons',
        license: info?.extmetadata?.LicenseShortName?.value || 'Wikimedia Commons',
      });
      if (out.length >= 4) break;
    }
    return out;
  } catch {
    return [];
  }
}

async function verifyImageLoadable(url) {
  try {
    let res = await fetch(url, {
      method: 'HEAD',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TripSphere/1.0)' },
      signal: AbortSignal.timeout(2200),
    });
    if (res.status === 405 || res.status === 403) {
      res = await fetch(url, {
        method: 'GET',
        headers: { Range: 'bytes=0-1023', 'User-Agent': 'Mozilla/5.0 (compatible; TripSphere/1.0)' },
        signal: AbortSignal.timeout(2400),
      });
    }
    if (!res.ok) return false;
    const ct = String(res.headers.get('content-type') || '').toLowerCase();
    return ct.startsWith('image/') && !ct.includes('svg');
  } catch {
    return false;
  }
}

async function fetchBingImages(query, coreTokens, cityTokens = []) {
  const url = `https://www.bing.com/images/search?q=${encodeURIComponent(query)}&form=HDRSC2&first=1`;
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept-Language': 'en-IN,en;q=0.9',
      Accept: 'text/html,application/xhtml+xml',
    },
    signal: AbortSignal.timeout(4500),
  });
  if (!response.ok) throw new Error(`Bing image search returned HTTP ${response.status}`);
  const html = await response.text();
  const rawCandidates = [];
  const seen = new Set();

  const metaRegex = /m="(\{[^"]*?\bmurl\b[^"]*?\})"/gi;
  for (const match of html.matchAll(metaRegex)) {
    try {
      const jsonText = match[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&');
      const obj = JSON.parse(jsonText);
      const imgUrl = obj.murl || '';
      const pageUrl = obj.purl || imgUrl;
      const title = obj.t || obj.desc || '';
      if (!imgUrl || seen.has(imgUrl) || BLOCKED_DOMAINS.test(imgUrl) || BAD_EXT.test(imgUrl)) continue;
      if (REJECT_TEXT.test(`${title} ${imgUrl}`)) continue;
      if (!sharesKeywords(`${title} ${imgUrl}`, coreTokens)) continue;
      if (coreTokens.length <= 1 && (!cityTokens.length || !sharesKeywords(`${title} ${imgUrl}`, cityTokens, 1))) continue;
      seen.add(imgUrl);
      rawCandidates.push({ url: imgUrl, sourceUrl: pageUrl, creator: 'Web search', license: 'Source linked' });
      if (rawCandidates.length >= 6) break;
    } catch {
      // ignore malformed card
    }
  }
  if (!rawCandidates.length) {
    const pairRegex = /murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;(?:[\s\S]{0,600}?&quot;t&quot;:&quot;([^&]*?)&quot;)?/gi;
    for (const match of html.matchAll(pairRegex)) {
      const imgUrl = match[1] || '';
      const title = match[2] || '';
      if (!imgUrl || seen.has(imgUrl) || BLOCKED_DOMAINS.test(imgUrl) || BAD_EXT.test(imgUrl)) continue;
      if (REJECT_TEXT.test(`${title} ${imgUrl}`)) continue;
      if (!sharesKeywords(`${title} ${imgUrl}`, coreTokens)) continue;
      if (coreTokens.length <= 1 && (!cityTokens.length || !sharesKeywords(`${title} ${imgUrl}`, cityTokens, 1))) continue;
      seen.add(imgUrl);
      rawCandidates.push({ url: imgUrl, sourceUrl: imgUrl, creator: 'Web search', license: 'Source linked' });
      if (rawCandidates.length >= 6) break;
    }
  }

  const verified = [];
  const checks = await Promise.all(
    rawCandidates.slice(0, 4).map(async (c) => ((await verifyImageLoadable(c.url)) ? c : null)),
  );
  for (const item of checks) {
    if (item) verified.push(item);
  }
  return verified;
}

export default async function handler(req, res) {
  const q = String(req.query?.q || '').trim();
  const city = String(req.query?.city || '').trim();
  const kind = String(req.query?.kind || 'place').trim();
  if (!q) return res.status(400).json({ available: false, candidates: [], error: 'Missing query' });

  const searchQuery = [q, city, kind === 'hotel' && !/\b(hotel|resort|inn|hostel)\b/i.test(q) ? 'hotel' : '']
    .filter(Boolean)
    .join(' ');
  const cacheKey = `${kind}|${searchQuery.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return res.status(200).json(cached.payload);
  }

  const coreTokens = distinctiveQueryTokens(q, city);
  const cityTokens = cleanTokens(city);

  try {
    const [wikiHits, commonsHits] = await Promise.all([
      fetchWikipediaCandidates(`"${q}" ${city}`.trim(), coreTokens, cityTokens),
      fetchCommonsCandidates(`"${q}" ${city}`.trim(), coreTokens, cityTokens),
    ]);

    const seen = new Set();
    const candidates = [];
    for (const item of [...wikiHits, ...commonsHits]) {
      if (!item?.url || seen.has(item.url)) continue;
      seen.add(item.url);
      candidates.push(item);
    }

    if (candidates.length < 2) {
      const bingHits = await fetchBingImages(searchQuery, coreTokens, cityTokens).catch(() => []);
      for (const item of bingHits) {
        if (!item?.url || seen.has(item.url)) continue;
        seen.add(item.url);
        candidates.push(item);
      }
    }

    const first = candidates[0];
    const payload = {
      available: candidates.length > 0,
      query: searchQuery,
      url: first?.url || '',
      sourceUrl: first?.sourceUrl || '',
      candidates: candidates.slice(0, 5),
      creator: first?.creator || 'Wikimedia Commons',
      license: { name: first?.license || 'Source linked', url: first?.sourceUrl || '' },
    };
    cache.set(cacheKey, { payload, fetchedAt: Date.now() });
    res.setHeader?.('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=300');
    return res.status(200).json(payload);
  } catch (error) {
    console.warn('Place image lookup failed:', error.message);
    return res.status(200).json({ available: false, query: searchQuery, url: '', candidates: [] });
  }
}
