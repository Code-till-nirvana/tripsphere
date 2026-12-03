/* global process */
import { createHash, randomBytes } from 'node:crypto';

const md5 = (value) => createHash('md5').update(value).digest('hex');
const quote = (value) => `"${String(value).replace(/([\\"])/g, '\\$1')}"`;

function digestHeader(challenge, method, uri, username, password) {
  const values = Object.fromEntries([...challenge.matchAll(/(\w+)=(?:"([^"]*)"|([^,\s]+))/g)].map((match) => [match[1], match[2] ?? match[3]]));
  const algorithm = String(values.algorithm || 'MD5').toUpperCase();
  const qopList = String(values.qop || '').split(',').map((item) => item.trim());
  const qop = qopList.includes('auth') ? 'auth' : '';
  const nonceCount = '00000001';
  const cnonce = randomBytes(12).toString('hex');
  let ha1 = md5(`${username}:${values.realm}:${password}`);
  if (algorithm === 'MD5-SESS') ha1 = md5(`${ha1}:${values.nonce}:${cnonce}`);
  const ha2 = md5(`${method}:${uri}`);
  const response = qop
    ? md5(`${ha1}:${values.nonce}:${nonceCount}:${cnonce}:${qop}:${ha2}`)
    : md5(`${ha1}:${values.nonce}:${ha2}`);
  return `Digest username=${quote(username)}, realm=${quote(values.realm)}, nonce=${quote(values.nonce)}, uri=${quote(uri)}, response=${quote(response)}, algorithm=${algorithm}${values.opaque ? `, opaque=${quote(values.opaque)}` : ''}${qop ? `, qop=${qop}, nc=${nonceCount}, cnonce=${quote(cnonce)}` : ''}`;
}

async function requestDigest(url, username, password) {
  const first = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(9000) });
  if (first.status !== 401) return first;
  const challenge = first.headers.get('www-authenticate') || '';
  if (!challenge.toLowerCase().startsWith('digest ')) throw new Error('eTravelSmart did not return a Digest authentication challenge.');
  const parsed = new URL(url);
  const uri = `${parsed.pathname}${parsed.search}`;
  const authorization = digestHeader(challenge.slice(7), 'GET', uri, username, password);
  return fetch(url, { headers: { Accept: 'application/json', Authorization: authorization }, signal: AbortSignal.timeout(9000) });
}

export default async function handler(req, res) {
  const { origin = '', destination = '', date = '', busType = 'Any type' } = req.query || {};
  if (!origin.trim() || !destination.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ available: false, buses: [], error: 'Provide origin, destination and a valid journey date.' });
  const base = process.env.ETRAVELSMART_API_BASE_URL;
  const username = process.env.ETRAVELSMART_USERNAME;
  const password = process.env.ETRAVELSMART_PASSWORD;
  if (!base || !username || !password) return res.status(200).json({ available: false, provider: 'eTravelSmart', buses: [], reason: 'eTravelSmart partner credentials and an IP-allow-listed API base URL are not configured.' });
  try {
    const url = new URL(`${base.replace(/\/$/, '')}/getAvailableBuses`);
    url.searchParams.set('sourceCity', origin.trim());
    url.searchParams.set('destinationCity', destination.trim());
    url.searchParams.set('doj', date);
    const response = await requestDigest(url, username, password);
    if (!response.ok) throw new Error(`eTravelSmart returned ${response.status}`);
    const payload = await response.json();
    const raw = payload.apiAvailableBuses || payload.data?.apiAvailableBuses || [];
    const buses = (Array.isArray(raw) ? raw : []).map((bus, index) => ({
      id: String(bus.routeScheduleId || bus.serviceId || index),
      operator: bus.operatorName || 'Bus operator',
      departure: bus.departureTime || '', arrival: bus.arrivalTime || '',
      durationMinutes: Number(bus.durationInMins) || null,
      busType: bus.busType || '', fare: Number.isFinite(Number(bus.fare)) && Number(bus.fare) > 0 ? Number(bus.fare) : null,
      availableSeats: Number.isFinite(Number(bus.availableSeats)) ? Number(bus.availableSeats) : null,
      boardingPoints: Array.isArray(bus.boardingPoints) ? bus.boardingPoints : [],
      droppingPoints: Array.isArray(bus.droppingPoints) ? bus.droppingPoints : [],
      amenities: Array.isArray(bus.busAmenities) ? bus.busAmenities : [],
      cancellationPolicy: bus.cancellationPolicy || '',
      source: 'eTravelSmart', bookingUrl: 'https://www.etravelsmart.com/'
    })).filter((bus) => !busType || busType === 'Any type' || bus.busType.toLowerCase().includes(busType.toLowerCase().replace(' / ', ' ')));
    return res.status(200).json({ available: true, provider: 'eTravelSmart', buses, updatedAt: new Date().toISOString(), reason: buses.length ? '' : 'No buses were returned for this route and date.' });
  } catch (error) {
    console.error('eTravelSmart search failed:', error);
    return res.status(200).json({ available: false, provider: 'eTravelSmart', buses: [], reason: 'The configured bus provider could not complete this search.' });
  }
}

