/* global process */
import { createHash, randomBytes } from 'node:crypto';

const ABHIBUS_BASE = 'https://www.abhibus.com';
const ABHIBUS_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'application/json',
  'Content-Type': 'application/json',
  Origin: ABHIBUS_BASE,
  Referer: `${ABHIBUS_BASE}/`,
};

const stationCache = new Map();
const STATION_CACHE_MS = 24 * 60 * 60 * 1000;

const md5 = (value) => createHash('md5').update(value).digest('hex');
const quote = (value) => `"${String(value).replace(/([\\"])/g, '\\$1')}"`;

function slug(value = '') {
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function formatRedBusDate(isoDate) {
  const match = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${match[3]}-${months[Number(match[2]) - 1] || 'Jan'}-${match[1]}`;
}

function parseTravelTimeMinutes(value) {
  const text = String(value || '').trim();
  const hms = text.match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
  if (hms) return Number(hms[1]) * 60 + Number(hms[2]);
  const hm = text.match(/(\d+)\s*h(?:\s*(\d+)\s*m)?/i);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2] || 0);
  return null;
}

function digestHeader(challenge, method, uri, username, password) {
  const values = Object.fromEntries(
    [...challenge.matchAll(/(\w+)=(?:"([^"]*)"|([^,\s]+))/g)].map((match) => [match[1], match[2] ?? match[3]])
  );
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

async function resolveAbhiBusStation(cityName) {
  const clean = String(cityName || '').split(',')[0].trim();
  const key = clean.toLowerCase();
  const cached = stationCache.get(key);
  if (cached && Date.now() - cached.cachedAt < STATION_CACHE_MS) return cached.station;

  const response = await fetch(`${ABHIBUS_BASE}/wap/SearchStations?s=${encodeURIComponent(clean)}`, {
    headers: ABHIBUS_HEADERS,
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`AbhiBus station lookup returned HTTP ${response.status}`);
  const list = await response.json();
  if (!Array.isArray(list) || list.length === 0) return null;

  const exact = list.find((item) => String(item.label || '').trim().toLowerCase() === key);
  const startsWith = list.find((item) => String(item.label || '').trim().toLowerCase().startsWith(key));
  const picked = exact || startsWith || list[0];
  const station = { id: Number(picked.id), label: String(picked.label || clean).trim() };
  if (!Number.isFinite(station.id) || station.id <= 0) return null;
  stationCache.set(key, { station, cachedAt: Date.now() });
  return station;
}

async function fetchAbhiBusInventory(origin, destination, date) {
  const [originStation, destStation] = await Promise.all([
    resolveAbhiBusStation(origin),
    resolveAbhiBusStation(destination),
  ]);
  if (!originStation || !destStation) {
    return {
      available: false,
      provider: 'AbhiBus',
      buses: [],
      reason: `Could not match "${origin}" or "${destination}" to an AbhiBus city.`,
    };
  }

  const abhibusSearchUrl = `${ABHIBUS_BASE}/bus_search/${encodeURIComponent(originStation.label)}/${originStation.id}/${encodeURIComponent(destStation.label)}/${destStation.id}/${date}/O`;
  const redbusSearchUrl = `https://www.redbus.in/bus-tickets/${slug(origin)}-to-${slug(destination)}?fromCityName=${encodeURIComponent(origin)}&toCityName=${encodeURIComponent(destination)}&onward=${formatRedBusDate(date)}`;

  const response = await fetch(`${ABHIBUS_BASE}/buslist/v3/services`, {
    method: 'POST',
    headers: { ...ABHIBUS_HEADERS, Referer: abhibusSearchUrl },
    body: JSON.stringify({
      source: originStation.label,
      sourceid: originStation.id,
      destination: destStation.label,
      destinationid: destStation.id,
      jdate: date,
      prd: 'mobile',
      filters: '1',
      isReturnJourney: '0',
    }),
    signal: AbortSignal.timeout(9000),
  });

  if (!response.ok) throw new Error(`AbhiBus services returned HTTP ${response.status}`);
  const data = await response.json();
  if (data.status === 'failure' || !Array.isArray(data.services)) {
    return {
      available: true,
      provider: 'AbhiBus',
      buses: [],
      abhibusSearchUrl,
      redbusSearchUrl,
      updatedAt: new Date().toISOString(),
      reason: data.message || 'No direct buses were found for this route and date.',
    };
  }

  const operators = data.operators || {};
  const buses = data.services.map((service, index) => {
    const opInfo = operators[String(service.operatorId)] || {};
    const fare = Number(service.fares?.offerPrice) || Number(service.fares?.fare) || null;
    const originalFare = Number(service.fares?.fare) || null;
    const busType = String(service.busTypeName || service.busServiceTypeName || service.busType || '').trim();
    const availableSeats = Number.isFinite(Number(service.seatStats?.availableSeats))
      ? Number(service.seatStats.availableSeats)
      : null;
    const seatsCapacity = Number.isFinite(Number(service.seatStats?.seatsCapacity))
      ? Number(service.seatStats.seatsCapacity)
      : null;
    const rating = Number(service.rating) > 0
      ? Number(service.rating)
      : Number(opInfo.rating) > 0
        ? Number(opInfo.rating)
        : null;

    return {
      id: String(service.serviceId || service.masterId || index),
      operator: String(service.travelerAgentName || opInfo.travelerAgentName || 'Bus operator').trim(),
      isGovt: opInfo.isGovtOperator === '1' || opInfo.isRTC === 1,
      departure: service.timings?.startTimeTwfFormat || service.timings?.startTime || '',
      departureLabel: service.timings?.startTime || service.timings?.startTimeTwfFormat || '',
      arrival: service.timings?.arriveTimeTwfFormat || service.timings?.arriveTime || '',
      arrivalLabel: service.timings?.arriveTime || service.timings?.arriveTimeTwfFormat || '',
      durationMinutes: parseTravelTimeMinutes(service.timings?.travelTime),
      busType,
      busTypeMapID: String(service.busTypeMapID || ''),
      isVolvo: Boolean(service.flags?.isVolvo || service.flags?.isVolvo9600 || /volvo|scania|mercedes|bharat\s*benz|ve\s*ac/i.test(busType)),
      fare: fare && fare > 0 ? fare : null,
      originalFare: originalFare && fare && originalFare > fare ? originalFare : null,
      discountMsg: String(service.discountMsg || '').trim(),
      availableSeats,
      seatsCapacity,
      singleBerths: Number(service.seatStats?.singleBerthsCount) || 0,
      windowSeats: Number(service.seatStats?.windowSeatCount) || 0,
      rating,
      tags: Array.isArray(service.tags) ? service.tags.map((tag) => tag?.title).filter(Boolean) : [],
      viaPlaces: String(service.viaPlaces || '').trim(),
      source: 'AbhiBus',
      bookingUrl: abhibusSearchUrl,
      redbusUrl: redbusSearchUrl,
    };
  });

  return {
    available: true,
    provider: 'AbhiBus',
    buses,
    abhibusSearchUrl,
    redbusSearchUrl,
    updatedAt: new Date().toISOString(),
    reason: buses.length ? '' : 'No buses were returned for this route and date.',
  };
}

export default async function handler(req, res) {
  const { origin = '', destination = '', date = '', busType = 'Any type' } = req.query || {};
  if (!origin.trim() || !destination.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ available: false, buses: [], error: 'Provide origin, destination and a valid journey date.' });
  }

  const base = process.env.ETRAVELSMART_API_BASE_URL;
  const username = process.env.ETRAVELSMART_USERNAME;
  const password = process.env.ETRAVELSMART_PASSWORD;

  if (base && username && password) {
    try {
      const url = new URL(`${base.replace(/\/$/, '')}/getAvailableBuses`);
      url.searchParams.set('sourceCity', origin.trim());
      url.searchParams.set('destinationCity', destination.trim());
      url.searchParams.set('doj', date);
      const response = await requestDigest(url, username, password);
      if (!response.ok) throw new Error(`eTravelSmart returned ${response.status}`);
      const payload = await response.json();
      const raw = payload.apiAvailableBuses || payload.data?.apiAvailableBuses || [];
      const buses = (Array.isArray(raw) ? raw : [])
        .map((bus, index) => ({
          id: String(bus.routeScheduleId || bus.serviceId || index),
          operator: bus.operatorName || 'Bus operator',
          departure: bus.departureTime || '',
          arrival: bus.arrivalTime || '',
          durationMinutes: Number(bus.durationInMins) || null,
          busType: bus.busType || '',
          fare: Number.isFinite(Number(bus.fare)) && Number(bus.fare) > 0 ? Number(bus.fare) : null,
          availableSeats: Number.isFinite(Number(bus.availableSeats)) ? Number(bus.availableSeats) : null,
          boardingPoints: Array.isArray(bus.boardingPoints) ? bus.boardingPoints : [],
          droppingPoints: Array.isArray(bus.droppingPoints) ? bus.droppingPoints : [],
          amenities: Array.isArray(bus.busAmenities) ? bus.busAmenities : [],
          cancellationPolicy: bus.cancellationPolicy || '',
          source: 'eTravelSmart',
          bookingUrl: 'https://www.etravelsmart.com/',
        }))
        .filter((bus) => !busType || busType === 'Any type' || bus.busType.toLowerCase().includes(busType.toLowerCase().replace(' / ', ' ')));
      return res.status(200).json({
        available: true,
        provider: 'eTravelSmart',
        buses,
        updatedAt: new Date().toISOString(),
        reason: buses.length ? '' : 'No buses were returned for this route and date.',
      });
    } catch (error) {
      console.error('eTravelSmart search failed:', error);
    }
  }

  try {
    const result = await fetchAbhiBusInventory(origin.trim(), destination.trim(), date);
    return res.status(200).json(result);
  } catch (error) {
    console.error('AbhiBus search failed:', error);
    return res.status(200).json({
      available: false,
      provider: 'AbhiBus',
      buses: [],
      reason: 'Bus inventory is temporarily unavailable. You can check AbhiBus or RedBus directly below.',
    });
  }
}
