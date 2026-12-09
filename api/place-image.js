const BLOCKED_DOMAINS = /(shutterstock|istockphoto|alamy|dreamstime|123rf|gettyimages|depositphotos|vecteezy|freepik|lookaside\.fbsbx|lookaside\.instagram|fbcdn\.net|pinimg\.com\/75x|wikimedia\.org\/wikipedia\/commons\/thumb\/[^/]+\/[^/]+\/\d{1,2}px)/i;
const BAD_EXT = /\.(svg|ico|gif)(\?|$)/i;
const cache = new Map();
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

async function fetchBingImages(query) {
  const url = `https://www.bing.com/images/search?q=${encodeURIComponent(query)}&form=HDRSC2&first=1`;
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept-Language': 'en-IN,en;q=0.9',
      Accept: 'text/html,application/xhtml+xml',
    },
    signal: AbortSignal.timeout(6500),
  });
  if (!response.ok) throw new Error(`Bing image search returned HTTP ${response.status}`);
  const html = await response.text();
  const candidates = [];
  const seen = new Set();
  const regex = /murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;(?:[\s\S]{0,400}?purl&quot;:&quot;(https?:\/\/[^&]+?)&quot;)?/g;
  for (const match of html.matchAll(regex)) {
    const imgUrl = match[1];
    const pageUrl = match[2] || imgUrl;
    if (!imgUrl || seen.has(imgUrl) || BLOCKED_DOMAINS.test(imgUrl) || BAD_EXT.test(imgUrl)) continue;
    seen.add(imgUrl);
    candidates.push({ url: imgUrl, sourceUrl: pageUrl });
    if (candidates.length >= 6) break;
  }
  return candidates;
}

export default async function handler(req, res) {
  const q = String(req.query?.q || '').trim();
  const city = String(req.query?.city || '').trim();
  const kind = String(req.query?.kind || 'place').trim();
  if (!q) return res.status(400).json({ available: false, candidates: [], error: 'Missing query' });

  const searchQuery = [q, city, kind === 'hotel' ? 'hotel' : ''].filter(Boolean).join(' ');
  const cacheKey = searchQuery.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return res.status(200).json(cached.payload);
  }

  try {
    let candidates = await fetchBingImages(searchQuery);
    if (!candidates.length && city) {
      candidates = await fetchBingImages(`${q} ${city}`);
    }
    const payload = {
      available: candidates.length > 0,
      query: searchQuery,
      url: candidates[0]?.url || '',
      sourceUrl: candidates[0]?.sourceUrl || '',
      candidates,
      creator: 'Web search',
      license: { name: 'Source linked', url: candidates[0]?.sourceUrl || '' },
    };
    cache.set(cacheKey, { payload, fetchedAt: Date.now() });
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400');
    return res.status(200).json(payload);
  } catch (error) {
    console.warn('Place image lookup failed:', error.message);
    return res.status(200).json({ available: false, query: searchQuery, url: '', candidates: [] });
  }
}
