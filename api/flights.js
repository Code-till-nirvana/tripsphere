/* global process, Buffer */
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const INDIAN_AIRPORTS = new Set([
  'BOM', 'DEL', 'BLR', 'MYQ', 'IXE', 'HYD', 'VGA', 'VTZ', 'TIR', 'MAA', 'CJB',
  'IXM', 'TRZ', 'CCU', 'RDP', 'IXB', 'PNQ', 'NAG', 'ISK', 'IXU', 'SAG', 'KLH',
  'AMD', 'STV', 'BDQ', 'HSR', 'BHU', 'JGA', 'JAI', 'UDR', 'JDH', 'JSA', 'BKB',
  'BHO', 'IDR', 'JLR', 'GWL', 'HJR', 'LKO', 'KNU', 'VNS', 'IXD', 'AGR', 'AYJ',
  'GOP', 'PAT', 'GAY', 'DBR', 'IXR', 'IXW', 'BBI', 'RPR', 'PAB', 'IXC', 'ATQ',
  'LUH', 'DED', 'PGH', 'SLV', 'KUU', 'DHM', 'KQH', 'KTU', 'COK', 'TRV', 'PNY',
  'HBX', 'GOI', 'GOX', 'SXR', 'IXJ', 'IXL', 'CCJ', 'CNN', 'GAU', 'SHL', 'IMF',
  'IXA', 'DIB', 'DMU',
]);

const AIRPORTS = {
  mumbai: 'BOM', 'navi mumbai': 'BOM', thane: 'BOM',
  delhi: 'DEL', 'new delhi': 'DEL', gurugram: 'DEL', gurgaon: 'DEL', noida: 'DEL', ghaziabad: 'DEL', faridabad: 'DEL',
  bengaluru: 'BLR', bangalore: 'BLR', mysuru: 'MYQ', mysore: 'MYQ', mangaluru: 'IXE', mangalore: 'IXE',
  hyderabad: 'HYD', secunderabad: 'HYD', vijayawada: 'VGA', visakhapatnam: 'VTZ', vizag: 'VTZ', tirupati: 'TIR',
  chennai: 'MAA', coimbatore: 'CJB', madurai: 'IXM', tiruchirappalli: 'TRZ', trichy: 'TRZ',
  kolkata: 'CCU', howrah: 'CCU', durgapur: 'RDP', bagdogra: 'IXB', siliguri: 'IXB',
  pune: 'PNQ', nagpur: 'NAG', nashik: 'ISK', aurangabad: 'IXU', 'chhatrapati sambhajinagar': 'IXU', shirdi: 'SAG', kolhapur: 'KLH',
  ahmedabad: 'AMD', surat: 'STV', vadodara: 'BDQ', rajkot: 'HSR', bhavnagar: 'BHU', jamnagar: 'JGA',
  jaipur: 'JAI', udaipur: 'UDR', jodhpur: 'JDH', jaisalmer: 'JSA', bikaner: 'BKB',
  bhopal: 'BHO', indore: 'IDR', ujjain: 'IDR', jabalpur: 'JLR', gwalior: 'GWL', khajuraho: 'HJR',
  lucknow: 'LKO', kanpur: 'KNU', varanasi: 'VNS', prayagraj: 'IXD', allahabad: 'IXD', agra: 'AGR', ayodhya: 'AYJ', gorakhpur: 'GOP',
  patna: 'PAT', gaya: 'GAY', darbhanga: 'DBR', ranchi: 'IXR', jamshedpur: 'IXW',
  bhubaneswar: 'BBI', puri: 'BBI', raipur: 'RPR', bilaspur: 'PAB',
  chandigarh: 'IXC', amritsar: 'ATQ', ludhiana: 'LUH', dehradun: 'DED', haridwar: 'DED', jawalpur: 'DED', rishikesh: 'DED', roorkee: 'DED', mussoorie: 'DED', nainital: 'PGH', haldwani: 'PGH', pantnagar: 'PGH', shimla: 'SLV', kullu: 'KUU', manali: 'KUU', kasol: 'KUU', dharamshala: 'DHM', mcleodganj: 'DHM',
  mathura: 'AGR', vrindavan: 'AGR', lonavala: 'PNQ', mahabaleshwar: 'PNQ', 'mount abu': 'UDR', pushkar: 'JAI', ajmer: 'KQH', kota: 'KTU', darjeeling: 'IXB', gangtok: 'IXB',
  ooty: 'CJB', kodaikanal: 'IXM', munnar: 'COK', alleppey: 'COK', alappuzha: 'COK', varkala: 'TRV', pondicherry: 'PNY', puducherry: 'PNY', hampi: 'HBX', gokarna: 'GOI',
  srinagar: 'SXR', jammu: 'IXJ', leh: 'IXL',
  goa: 'GOI', panaji: 'GOI', madgaon: 'GOI', mopa: 'GOX',
  kochi: 'COK', ernakulam: 'COK', thiruvananthapuram: 'TRV', trivandrum: 'TRV', kozhikode: 'CCJ', kannur: 'CNN',
  guwahati: 'GAU', shillong: 'SHL', imphal: 'IMF', agartala: 'IXA', dibrugarh: 'DIB', dimapur: 'DMU',
  // International airports & hubs
  tokyo: 'TYO', narita: 'NRT', haneda: 'HND', osaka: 'KIX', kyoto: 'KIX', sapporo: 'CTS', fukuoka: 'FUK', japan: 'TYO',
  paris: 'CDG', nice: 'NCE', lyon: 'LYS', france: 'CDG',
  london: 'LHR', manchester: 'MAN', edinburgh: 'EDI', 'united kingdom': 'LHR', uk: 'LHR',
  dubai: 'DXB', 'abu dhabi': 'AUH', sharjah: 'SHJ', doha: 'DOH', muscat: 'MCT', riyadh: 'RUH', jeddah: 'JED',
  singapore: 'SIN', bangkok: 'BKK', phuket: 'HKT', chiangmai: 'CNX', 'kuala lumpur': 'KUL', bali: 'DPS', denpasar: 'DPS', jakarta: 'CGK',
  hanoi: 'HAN', 'ho chi minh city': 'SGN', seoul: 'ICN', 'hong kong': 'HKG', taipei: 'TPE',
  beijing: 'PEK', shanghai: 'PVG', guangzhou: 'CAN', china: 'PEK',
  moscow: 'SVO', 'saint petersburg': 'LED', 'st. petersburg': 'LED', russia: 'SVO',
  zurich: 'ZRH', geneva: 'GVA', zermatt: 'ZRH', switzerland: 'ZRH',
  rome: 'FCO', milan: 'MXP', venice: 'VCE', florence: 'FLR', italy: 'FCO',
  frankfurt: 'FRA', munich: 'MUC', berlin: 'BER', germany: 'FRA',
  amsterdam: 'AMS', brussels: 'BRU', vienna: 'VIE', prague: 'PRG',
  madrid: 'MAD', barcelona: 'BCN', lisbon: 'LIS', spain: 'MAD',
  istanbul: 'IST', cairo: 'CAI', athens: 'ATH',
  'new york': 'JFK', 'los angeles': 'LAX', 'san francisco': 'SFO', chicago: 'ORD', miami: 'MIA', 'washington': 'IAD', 'united states': 'JFK', usa: 'JFK',
  toronto: 'YYZ', vancouver: 'YVR', canada: 'YYZ',
  sydney: 'SYD', melbourne: 'MEL', auckland: 'AKL', australia: 'SYD',
  male: 'MLE', maldives: 'MLE', colombo: 'CMB', kathmandu: 'KTM', dhaka: 'DAC',
};

function airportCodeFor(value = '') {
  const raw = String(value).trim();
  if (/^[A-Z]{3}$/.test(raw)) return raw;
  const parts = raw.split(',').map((part) => part.trim().toLowerCase()).filter(Boolean);
  for (const part of parts) {
    if (AIRPORTS[part]) return AIRPORTS[part];
  }
  return null;
}

function pad2(n) {
  return String(Number.isFinite(Number(n)) ? Number(n) : 0).padStart(2, '0');
}

function formatTime(arr) {
  if (!Array.isArray(arr)) return '';
  return `${pad2(arr[0])}:${pad2(arr[1])}`;
}

function formatDdmmyyyy(isoDate) {
  const match = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : isoDate;
}

function mmtUrl(fromCode, toCode, isoDate) {
  const isIntl = !INDIAN_AIRPORTS.has(fromCode) || !INDIAN_AIRPORTS.has(toCode);
  return `https://www.makemytrip.com/flight/search?itinerary=${encodeURIComponent(fromCode)}-${encodeURIComponent(toCode)}-${formatDdmmyyyy(isoDate)}&tripType=O&paxType=A-1_C-0_I-0&intl=${isIntl ? 'true' : 'false'}&cabinClass=E&lang=eng`;
}

function skyscannerUrl(fromCode, toCode, isoDate) {
  const m = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const yymmdd = m ? `${m[1].slice(2)}${m[2]}${m[3]}` : '';
  return `https://www.skyscanner.co.in/transport/flights/${encodeURIComponent(String(fromCode).toLowerCase())}/${encodeURIComponent(String(toCode).toLowerCase())}/${yymmdd}/?adults=1&cabinclass=economy&rtn=0`;
}

function indigoUrl(fromCode, toCode) {
  return `https://www.goindigo.in/booking/select-flight.html?origin=${encodeURIComponent(fromCode || '')}&destination=${encodeURIComponent(toCode || '')}`;
}

const CLEARTRIP_CITY_SLUGS = {
  delhi: ['new-delhi', 'delhi'],
  'new delhi': ['new-delhi', 'delhi'],
  bengaluru: ['bengaluru', 'bangalore'],
  bangalore: ['bengaluru', 'bangalore'],
  mumbai: ['mumbai'],
  bhopal: ['bhopal'],
  jaipur: ['jaipur'],
  hyderabad: ['hyderabad'],
  chennai: ['chennai'],
  kolkata: ['kolkata'],
  pune: ['pune'],
  ahmedabad: ['ahmedabad'],
  goa: ['goa'],
  kochi: ['kochi'],
  lucknow: ['lucknow'],
  varanasi: ['varanasi'],
  indore: ['indore'],
  chandigarh: ['chandigarh'],
  amritsar: ['amritsar'],
  srinagar: ['srinagar'],
  tokyo: ['tokyo'],
  paris: ['paris'],
  london: ['london'],
  dubai: ['dubai'],
  singapore: ['singapore'],
  bangkok: ['bangkok'],
  moscow: ['moscow'],
  'new york': ['new-york'],
};

function citySlugsFor(city = '') {
  const base = String(city || '').split(',')[0].trim().toLowerCase();
  if (CLEARTRIP_CITY_SLUGS[base]) return CLEARTRIP_CITY_SLUGS[base];
  const hyphen = base.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return hyphen ? [hyphen] : [];
}

function cleartripUrlFor(origin, destination) {
  const fromSlug = citySlugsFor(origin)[0] || 'delhi';
  const toSlug = citySlugsFor(destination)[0] || 'mumbai';
  return `https://www.cleartrip.com/flight-schedule/${encodeURIComponent(fromSlug)}-${encodeURIComponent(toSlug)}-flights.html`;
}

function encodeVarint(num) {
  const bytes = [];
  let v = num >>> 0;
  while (v >= 0x80) {
    bytes.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  bytes.push(v);
  return bytes;
}

function pbBytes(fieldNum, bytes) {
  return [...encodeVarint((fieldNum << 3) | 2), ...encodeVarint(bytes.length), ...bytes];
}

function pbVarint(fieldNum, value) {
  return [...encodeVarint((fieldNum << 3) | 0), ...encodeVarint(value)];
}

function pbStr(fieldNum, text) {
  return pbBytes(fieldNum, [...Buffer.from(String(text || ''), 'utf8')]);
}

function buildGoogleFlightsTfs(fromCode, toCode, date) {
  if (!fromCode || !toCode || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
  const airport = (code) => [...pbVarint(1, 1), ...pbStr(2, code)];
  const leg = [...pbStr(2, date), ...pbBytes(13, airport(fromCode)), ...pbBytes(14, airport(toCode))];
  const root = [
    ...pbVarint(1, 28),
    ...pbVarint(2, 2),
    ...pbBytes(3, leg),
    ...pbVarint(8, 1),
    ...pbVarint(9, 1),
    ...pbVarint(14, 1),
    ...pbVarint(19, 1),
  ];
  return Buffer.from(root).toString('base64url');
}

function parseIsoDurationMinutes(iso = '') {
  const m = String(iso || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!m) return null;
  const mins = Number(m[1] || 0) * 60 + Number(m[2] || 0);
  return mins > 0 ? mins : null;
}

function formatFlightNumLabel(raw = '') {
  const clean = String(raw || '').trim().toUpperCase();
  const m = clean.match(/^([A-Z0-9]{2})[-\s]?(\d{1,5})$/);
  return m ? `${m[1]}-${m[2]}` : clean;
}

async function fetchCleartripScheduleFlights({ origin, destination, fromCode, toCode, date, mmtBookingUrl, gUrl, skyUrl }) {
  const fromSlugs = citySlugsFor(origin);
  const toSlugs = citySlugsFor(destination);
  const pairs = [];
  for (const f of fromSlugs) {
    for (const t of toSlugs) {
      if (f !== t) pairs.push(`https://www.cleartrip.com/flight-schedule/${encodeURIComponent(f)}-${encodeURIComponent(t)}-flights.html`);
    }
  }

  for (const scheduleUrl of pairs.slice(0, 3)) {
    try {
      const response = await fetch(scheduleUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'en-IN,en;q=0.9',
          Accept: 'text/html,application/xhtml+xml',
        },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) continue;
      const html = await response.text();
      const ldMatches = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
      const ldFlights = [];
      for (const m of ldMatches) {
        try {
          const obj = JSON.parse(m[1]);
          if (obj?.['@type'] === 'Flight') ldFlights.push(obj);
        } catch {
          // ignore template placeholders
        }
      }
      if (!ldFlights.length) continue;

      const priceMap = new Map();
      const cardRegex = /([A-Z0-9]{2}[-\s]?\d{1,5})<\/p>[\s\S]{0,1400}?stop-info[^>]*>([^<]*)<[\s\S]{0,900}?final-price[^>]*>([^<]*)</gi;
      for (const m of html.matchAll(cardRegex)) {
        const key = formatFlightNumLabel(m[1]);
        const stopText = String(m[2] || '').trim().toLowerCase();
        const priceNum = Number(String(m[3] || '').replace(/[^0-9.]/g, ''));
        if (!priceMap.has(key)) {
          priceMap.set(key, {
            price: Number.isFinite(priceNum) && priceNum > 0 ? priceNum : null,
            stops: /non[-\s]?stop/i.test(stopText) ? 0 : (stopText.match(/(\d+)\s*stop/) ? Number(RegExp.$1) : 0),
          });
        }
      }

      const seen = new Set();
      const flights = [];
      for (let i = 0; i < ldFlights.length; i += 1) {
        const item = ldFlights[i];
        const fNum = formatFlightNumLabel(item.flightNumber || '');
        const depTimeMatch = String(item.departureTime || '').match(/T(\d{2}:\d{2})/);
        const arrTimeMatch = String(item.arrivalTime || '').match(/T(\d{2}:\d{2})/);
        const depAirport = String(item.departureAirport?.iataCode || fromCode || '').trim();
        const arrAirport = String(item.arrivalAirport?.iataCode || toCode || '').trim();
        const depAirportName = String(item.departureAirport?.name || '').trim();
        const arrAirportName = String(item.arrivalAirport?.name || '').trim();
        const airline = String(item.provider?.name || item.airline?.name || item.name?.split(' ')?.[0] || 'Airline').trim();
        const departure = depTimeMatch?.[1] || '';
        const arrival = arrTimeMatch?.[1] || '';
        const durationMinutes = parseIsoDurationMinutes(item.estimatedFlightDuration);
        const cardMeta = priceMap.get(fNum) || {};
        const dedupeKey = `${fNum}-${departure}-${depAirport}-${arrAirport}`;
        if (!fNum || seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        flights.push({
          id: `ct-${fNum}-${departure}-${i}`,
          airline,
          flightNumber: fNum,
          departure,
          arrival,
          departureAirport: depAirport,
          arrivalAirport: arrAirport,
          departureAirportName: depAirportName,
          arrivalAirportName: arrAirportName,
          durationMinutes,
          stops: cardMeta.stops ?? 0,
          via: '',
          aircraft: '',
          price: cardMeta.price ?? null,
          priceNote: cardMeta.price ? `Route fare indicator · verify for ${date}` : '',
          baggage: 'Check airline cabin/check-in baggage rules',
          bookingUrl: mmtBookingUrl,
          cleartripUrl: scheduleUrl,
          indigoUrl: indigoUrl(depAirport || fromCode, arrAirport || toCode),
          googleFlightsUrl: gUrl,
          skyscannerUrl: skyUrl,
        });
      }
      if (flights.length) {
        return { flights, scheduleUrl };
      }
    } catch {
      // try next slug variant
    }
  }
  return { flights: [], scheduleUrl: pairs[0] || '' };
}

function parseDurationWordsToMinutes(text = '') {
  const clean = String(text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  const hMatch = clean.match(/(\d+)\s*h/i);
  const mMatch = clean.match(/(\d+)\s*m/i);
  const mins = Number(hMatch?.[1] || 0) * 60 + Number(mMatch?.[1] || 0);
  return mins > 0 ? mins : null;
}

async function fetchMakeMyTripSsrFlights({ origin, destination, fromCode, toCode, date, mmtBookingUrl, ctUrl, gUrl, skyUrl }) {
  const toUnderscore = (s) => s.replace(/-/g, '_');
  const fromSlugs = [...new Set(citySlugsFor(origin).map(toUnderscore))];
  const toSlugs = [...new Set(citySlugsFor(destination).map(toUnderscore))];
  const urls = [];
  for (const f of fromSlugs) {
    for (const t of toSlugs) {
      if (f !== t) urls.push(`https://www.makemytrip.com/flights/${encodeURIComponent(f)}-${encodeURIComponent(t)}-cheap-airtickets.html`);
    }
  }
  for (const pageUrl of urls.slice(0, 2)) {
    try {
      const response = await fetch(pageUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'en-IN,en;q=0.9',
          Accept: 'text/html,application/xhtml+xml',
        },
        signal: AbortSignal.timeout(5500),
      });
      if (!response.ok) continue;
      const html = await response.text();
      const ndMatch = html.match(/id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
      if (!ndMatch) continue;
      const nextJson = JSON.parse(ndMatch[1]);
      const journeysByKey = new Map();
      const faresByKey = new Map();

      const walk = (node, depth = 0) => {
        if (!node || typeof node !== 'object' || depth > 9) return;
        if (!Array.isArray(node)) {
          if (typeof node.depTime === 'string' && typeof node.arrTime === 'string' && node.depCityCd && node.arrCityCd) {
            for (const [k, v] of Object.entries(node)) {
              if (k.includes('$') && v && typeof v === 'object' && v.depTime) journeysByKey.set(k, v);
            }
          }
          if (Array.isArray(node.journeyKeys) && Number.isFinite(Number(node.fare)) && Number(node.fare) > 0) {
            for (const jk of node.journeyKeys) {
              if (!faresByKey.has(jk)) faresByKey.set(jk, Number(node.fare));
            }
          }
          if (node.journeyKeys === undefined) {
            for (const [k, v] of Object.entries(node)) {
              if (k.includes('$') && v && typeof v === 'object' && typeof v.depTime === 'string' && v.journeyHeader) {
                journeysByKey.set(k, v);
              } else if (v && typeof v === 'object') {
                walk(v, depth + 1);
              }
            }
          }
        } else {
          for (const item of node) walk(item, depth + 1);
        }
      };
      walk(nextJson?.props?.pageProps);

      const seen = new Set();
      const flights = [];
      let idx = 0;
      for (const [jKey, j] of journeysByKey.entries()) {
        const keyParts = jKey.split('$');
        const legId = keyParts[3] || j.flightDetail?.legList?.[0]?.legID || '';
        const fNum = formatFlightNumLabel(legId);
        const airline = String(j.journeyHeader || 'Airline').trim();
        const departure = String(j.depTime || '').trim();
        const arrival = String(j.arrTime || '').trim();
        const depAirport = String(j.depCityCd || fromCode || '').trim();
        const arrAirport = String(j.arrCityCd || toCode || '').trim();
        const durMins = Number(j.duration?.h || 0) * 60 + Number(j.duration?.m || 0) || parseDurationWordsToMinutes(j.flightDuration);
        const stops = Number.isFinite(Number(j.stops)) ? Number(j.stops) : 0;
        const price = faresByKey.get(jKey) || null;
        const dedupeKey = `${fNum}-${departure}-${depAirport}-${arrAirport}`;
        if (!fNum || !departure || seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        flights.push({
          id: `mmt-${fNum}-${departure}-${idx++}`,
          airline,
          flightNumber: fNum,
          departure,
          arrival,
          departureAirport: depAirport,
          arrivalAirport: arrAirport,
          departureAirportName: String(j.depCity || '').replace(/<[^>]*>/g, '').trim(),
          arrivalAirportName: String(j.arrCity || '').replace(/<[^>]*>/g, '').trim(),
          durationMinutes: durMins > 0 ? durMins : null,
          stops,
          via: '',
          aircraft: '',
          price,
          priceNote: price ? `MakeMyTrip route fare · verify for ${date}` : '',
          baggage: 'Check airline cabin/check-in baggage rules',
          bookingUrl: mmtBookingUrl,
          cleartripUrl: ctUrl,
          indigoUrl: indigoUrl(depAirport || fromCode, arrAirport || toCode),
          googleFlightsUrl: gUrl,
          skyscannerUrl: skyUrl,
        });
      }
      if (flights.length) return { flights, status: response.status, url: pageUrl };
    } catch {
      // try next slug
    }
  }
  return { flights: [], status: 0, url: urls[0] || '' };
}

async function fetchEaseMyTripSsrFlights({ origin, destination, fromCode, toCode, date, mmtBookingUrl, ctUrl, gUrl, skyUrl }) {
  if (!fromCode || !toCode) return { flights: [], status: 0 };
  const fromSlugs = citySlugsFor(origin);
  const toSlugs = citySlugsFor(destination);
  const urls = [];
  for (const f of fromSlugs) {
    for (const t of toSlugs) {
      if (f !== t) urls.push(`https://www.easemytrip.com/flights/${encodeURIComponent(f)}-${fromCode.toLowerCase()}-to-${encodeURIComponent(t)}-${toCode.toLowerCase()}/`);
    }
  }
  for (const pageUrl of urls.slice(0, 2)) {
    try {
      const response = await fetch(pageUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'en-IN,en;q=0.9',
          Accept: 'text/html,application/xhtml+xml',
        },
        signal: AbortSignal.timeout(5500),
      });
      if (!response.ok) continue;
      const html = await response.text();
      const blocks = html.split(/<div class=["']?_ow-airline-info["']?\s*>/i).slice(1);
      const seen = new Set();
      const flights = [];
      blocks.forEach((blk, idx) => {
        const airline = blk.match(/_ow-airline-name[^>]*>([^<]+)</)?.[1]?.trim() || '';
        const rawNum = blk.match(/_ow-flight-number[^>]*>([^<]+)</)?.[1]?.trim() || '';
        if (!airline || !rawNum || /escHtml/i.test(`${airline} ${rawNum}`)) return;
        const fNum = formatFlightNumLabel(rawNum);
        const times = [...blk.matchAll(/_ow-time[^>]*>([^<]+)</g)].map((m) => m[1].trim());
        const cities = [...blk.matchAll(/_ow-city[^>]*>([^<]+)</g)].map((m) => m[1].trim());
        const durRaw = blk.match(/_ow-duration[^>]*>([^<]+)/)?.[1]?.trim() || '';
        const stopRaw = blk.match(/_ow-nonstop[^>]*>([^<]+)</)?.[1]?.trim() || '';
        const rawPrice = blk.match(/_ow-price[^>]*>[\s\S]{0,80}?>\s*([\d,]+)/)?.[1]?.replace(/,/g, '');
        const priceNum = Number(rawPrice);
        const price = Number.isFinite(priceNum) && priceNum > 0 ? priceNum : null;
        const departure = times[0] || '';
        const arrival = times[1] || '';
        const depCityName = cities[0] || '';
        const arrCityName = cities[1] || '';
        const arrCode = /noida|jewar/i.test(arrCityName) ? 'DXN' : toCode;
        const stops = /non[-\s]?stop/i.test(stopRaw) ? 0 : (stopRaw.match(/(\d+)\s*stop/i) ? Number(RegExp.$1) : 0);
        const dedupeKey = `${fNum}-${departure}-${fromCode}-${arrCode}`;
        if (!departure || seen.has(dedupeKey)) return;
        seen.add(dedupeKey);

        flights.push({
          id: `emt-${fNum}-${departure}-${idx}`,
          airline,
          flightNumber: fNum,
          departure,
          arrival,
          departureAirport: fromCode,
          arrivalAirport: arrCode,
          departureAirportName: depCityName,
          arrivalAirportName: arrCityName,
          durationMinutes: parseDurationWordsToMinutes(durRaw),
          stops,
          via: '',
          aircraft: blk.match(/_plntyp[^>]*>([^<]+)</)?.[1]?.trim() || '',
          price,
          priceNote: price ? `EaseMyTrip route fare · verify for ${date}` : '',
          baggage: 'Check airline cabin/check-in baggage rules',
          bookingUrl: mmtBookingUrl,
          cleartripUrl: ctUrl,
          indigoUrl: indigoUrl(fromCode, arrCode),
          googleFlightsUrl: gUrl,
          skyscannerUrl: skyUrl,
        });
      });
      if (flights.length) return { flights, status: response.status, url: pageUrl };
    } catch {
      // try next slug
    }
  }
  return { flights: [], status: 0 };
}

async function runScraplingFlightScraper(fromQuery, toQuery, date) {
  const scriptPath = path.resolve(process.cwd(), 'scripts', 'scrapling_flights.py');
  try {
    const { stdout } = await execFileAsync(
      'python',
      [scriptPath, '--origin', fromQuery, '--destination', toQuery, '--date', date],
      { timeout: 15000, maxBuffer: 4 * 1024 * 1024 },
    );
    const jsonLine =
      String(stdout || '')
        .trim()
        .split(/\r?\n/)
        .reverse()
        .find((line) => line.trim().startsWith('{')) || '{}';
    const parsed = JSON.parse(jsonLine);
    return Array.isArray(parsed.flights) ? parsed.flights : [];
  } catch {
    return [];
  }
}

function googleFlightsUrl(fromVal, toVal, isoDate) {
  const q = `Flights to ${toVal} from ${fromVal} on ${isoDate} oneway`;
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}&curr=INR&hl=en`;
}

function parseGoogleFlightsHtml(html, fromCode, toCode, date) {
  const match = html.match(/AF_initDataCallback\(\{key:\s*'ds:1',[\s\S]*?data:([\s\S]*?),\s*sideChannel:/);
  if (!match) return [];
  const parsed = JSON.parse(match[1]);
  const best = Array.isArray(parsed?.[2]?.[0]) ? parsed[2][0] : [];
  const other = Array.isArray(parsed?.[3]?.[0]) ? parsed[3][0] : [];
  const items = [...best, ...other];
  const bookingUrl = fromCode && toCode ? mmtUrl(fromCode, toCode, date) : googleFlightsUrl(fromCode || '', toCode || '', date);
  const gUrl = googleFlightsUrl(fromCode || '', toCode || '', date);

  const seen = new Set();
  const flights = [];
  for (let i = 0; i < items.length; i += 1) {
    const entry = items[i];
    const flight = entry?.[0];
    if (!Array.isArray(flight)) continue;
    const segs = Array.isArray(flight[2]) ? flight[2] : [];
    const layovers = Array.isArray(flight[13]) ? flight[13] : [];
    const airline = String(flight[1]?.[0] || segs[0]?.[22]?.[3] || 'Airline').trim();
    const flightNumbers = segs
      .map((s) => (s?.[22]?.[0] && s?.[22]?.[1] ? `${s[22][0]}-${s[22][1]}` : ''))
      .filter(Boolean)
      .join(' · ');
    const depAirport = String(flight[3] || segs[0]?.[3] || fromCode || '').trim();
    const arrAirport = String(flight[6] || segs.at(-1)?.[6] || toCode || '').trim();
    const depAirportName = String(segs[0]?.[4] || '').trim();
    const arrAirportName = String(segs.at(-1)?.[5] || '').trim();
    const departure = formatTime(flight[5]);
    const arrival = formatTime(flight[8]);
    const durationMinutes = Number.isFinite(Number(flight[9])) ? Number(flight[9]) : null;
    const stops = Math.max(0, segs.length - 1);
    const via = layovers.map((l) => l?.[1]).filter(Boolean).join(', ');
    const aircraft = String(segs[0]?.[17] || '').trim();
    const rawPrice = Number(entry?.[1]?.[0]?.[1]);
    const price = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : null;

    const id = `${flightNumbers || `${airline}-${departure}-${depAirport}-${arrAirport}`}-${i}`;
    const dedupeKey = `${flightNumbers}-${departure}-${arrAirport}-${price}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    flights.push({
      id,
      airline,
      flightNumber: flightNumbers,
      departure,
      arrival,
      departureAirport: depAirport,
      arrivalAirport: arrAirport,
      departureAirportName: depAirportName,
      arrivalAirportName: arrAirportName,
      durationMinutes,
      stops,
      via,
      aircraft,
      price,
      baggage: 'Check airline cabin/check-in baggage rules',
      bookingUrl,
      googleFlightsUrl: gUrl,
    });
  }
  return flights;
}

export default async function handler(req, res) {
  const { origin = '', destination = '', date = '', returnDate = '' } = req.query || {};
  if (!origin.trim() || !destination.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ available: false, flights: [], error: 'Provide origin, destination and a valid departure date.' });
  }

  const endpoint = process.env.FLIGHT_SEARCH_API_URL;
  if (endpoint) {
    try {
      const url = new URL(endpoint);
      for (const [key, value] of Object.entries({ origin, destination, date, returnDate })) if (value) url.searchParams.set(key, value);
      const headers = { Accept: 'application/json' };
      if (process.env.FLIGHT_SEARCH_API_KEY) headers.Authorization = `Bearer ${process.env.FLIGHT_SEARCH_API_KEY}`;
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(`Provider returned ${response.status}`);
      const data = await response.json();
      const flights = (Array.isArray(data.flights) ? data.flights : []).map((flight, index) => ({
        id: String(flight.id || flight.flightNumber || index),
        airline: String(flight.airline || ''),
        flightNumber: String(flight.flightNumber || ''),
        departure: String(flight.departure || ''),
        arrival: String(flight.arrival || ''),
        durationMinutes: Number(flight.durationMinutes) || null,
        stops: flight.stops !== null && flight.stops !== undefined && Number.isFinite(Number(flight.stops)) ? Number(flight.stops) : null,
        price: Number.isFinite(Number(flight.price)) && Number(flight.price) > 0 ? Number(flight.price) : null,
        baggage: String(flight.baggage || ''),
        bookingUrl: String(flight.bookingUrl || ''),
      }));
      return res.status(200).json({ available: flights.length > 0, flights, source: data.source || '', updatedAt: data.updatedAt || null, reason: flights.length ? '' : 'The configured provider returned no matching flights.' });
    } catch (error) {
      console.error('Flight search provider failed:', error);
    }
  }

  const fromCode = airportCodeFor(origin);
  const toCode = airportCodeFor(destination);
  if (fromCode && toCode && fromCode === toCode) {
    return res.status(200).json({
      available: false,
      flights: [],
      source: 'Google Flights',
      bookingUrl: 'https://www.makemytrip.com/flights/',
      googleFlightsUrl: googleFlightsUrl(fromCode, toCode, date),
      updatedAt: new Date().toISOString(),
      reason: `Both cities share the same nearest airport (${fromCode}). Choose road or rail for this short hop.`,
    });
  }
  const fromQuery = fromCode || origin.split(',')[0].trim();
  const toQuery = toCode || destination.split(',')[0].trim();
  const tfs = buildGoogleFlightsTfs(fromCode, toCode, date);
  const gUrl = googleFlightsUrl(fromQuery, toQuery, date);
  const gSearchUrl = tfs
    ? `https://www.google.com/travel/flights/search?tfs=${tfs}&curr=INR&hl=en&gl=in`
    : gUrl;
  const mmtBookingUrl = fromCode && toCode ? mmtUrl(fromCode, toCode, date) : gUrl;
  const skyUrl = fromCode && toCode ? skyscannerUrl(fromCode, toCode, date) : gUrl;
  const ctUrl = cleartripUrlFor(origin, destination);

  const gHeaders = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept-Language': 'en-IN,en;q=0.9',
    Accept: 'text/html,application/xhtml+xml',
    Cookie: 'CONSENT=YES+cb.20210720-07-p0.en+FX+410; SOCS=CAESHAgBEhJnd3NfMjAyNDA4MTUtMF9SQzEaAmVuIAEaBgiA_LyaBg',
  };

  const gTask = (async () => {
    try {
      const response = await fetch(gSearchUrl, { headers: gHeaders, signal: AbortSignal.timeout(5500) });
      if (!response.ok) return [];
      const html = await response.text();
      return parseGoogleFlightsHtml(html, fromCode || fromQuery, toCode || toQuery, date).map((f) => ({
        ...f,
        cleartripUrl: ctUrl,
        indigoUrl: indigoUrl(f.departureAirport || fromCode, f.arrivalAirport || toCode),
        skyscannerUrl: skyUrl,
      }));
    } catch {
      return [];
    }
  })();

  const ctTask = fetchCleartripScheduleFlights({
    origin,
    destination,
    fromCode: fromCode || fromQuery,
    toCode: toCode || toQuery,
    date,
    mmtBookingUrl,
    gUrl,
    skyUrl,
  }).catch(() => ({ flights: [], scheduleUrl: ctUrl }));

  const mmtTask = fetchMakeMyTripSsrFlights({
    origin,
    destination,
    fromCode: fromCode || fromQuery,
    toCode: toCode || toQuery,
    date,
    mmtBookingUrl,
    ctUrl,
    gUrl,
    skyUrl,
  }).catch(() => ({ flights: [], status: 0 }));

  const emtTask = fetchEaseMyTripSsrFlights({
    origin,
    destination,
    fromCode: fromCode || fromQuery,
    toCode: toCode || toQuery,
    date,
    mmtBookingUrl,
    ctUrl,
    gUrl,
    skyUrl,
  }).catch(() => ({ flights: [], status: 0 }));

  const [gSettled, mmtSettled, emtSettled, ctSettled] = await Promise.allSettled([gTask, mmtTask, emtTask, ctTask]);
  const gFlights = gSettled.status === 'fulfilled' ? gSettled.value : [];
  const mmtFlights = mmtSettled.status === 'fulfilled' ? mmtSettled.value?.flights || [] : [];
  const emtFlights = emtSettled.status === 'fulfilled' ? emtSettled.value?.flights || [] : [];
  const ctFlights = ctSettled.status === 'fulfilled' ? ctSettled.value?.flights || [] : [];

  console.info('[flights] provider counts:', JSON.stringify({ g: gFlights.length, mmt: mmtFlights.length, emt: emtFlights.length, ct: ctFlights.length }));

  let flights = [];
  let sourceLabel = 'Google Flights';
  if (gFlights.length) {
    flights = gFlights;
  } else if (mmtFlights.length) {
    flights = mmtFlights;
    sourceLabel = 'MakeMyTrip Schedule & Fares';
  } else if (emtFlights.length) {
    flights = emtFlights;
    sourceLabel = 'EaseMyTrip Schedule & Fares';
  } else if (ctFlights.length) {
    flights = ctFlights;
    sourceLabel = 'Cleartrip Schedule & Fares';
  }

  // Fallback 2: Scrapling when local Python runtime is available and both HTTP providers returned empty
  if (!flights.length) {
    const scraplingFlights = await runScraplingFlightScraper(fromQuery, toQuery, date);
    if (scraplingFlights.length) {
      flights = scraplingFlights.map((f) => ({
        ...f,
        bookingUrl: mmtBookingUrl,
        cleartripUrl: ctUrl,
        indigoUrl: indigoUrl(f.departureAirport || fromCode, f.arrivalAirport || toCode),
        googleFlightsUrl: gUrl,
        skyscannerUrl: skyUrl,
      }));
      sourceLabel = 'Scrapling (Google Flights)';
    }
  }

  if (flights.length) {
    res.setHeader?.('Cache-Control', 'public, max-age=180, s-maxage=900, stale-while-revalidate=1800');
  }
  return res.status(200).json({
    available: flights.length > 0,
    flights,
    source: sourceLabel,
    bookingUrl: mmtBookingUrl,
    cleartripUrl: ctUrl,
    googleFlightsUrl: gUrl,
    skyscannerUrl: skyUrl,
    updatedAt: new Date().toISOString(),
    reason: flights.length ? '' : 'No flights were returned for this route and date. Check MakeMyTrip, Cleartrip, Skyscanner, or Google Flights below.',
  });
}
