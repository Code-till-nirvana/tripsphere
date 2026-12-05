/* global process */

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
  return `https://www.makemytrip.com/flight/search?itinerary=${encodeURIComponent(fromCode)}-${encodeURIComponent(toCode)}-${formatDdmmyyyy(isoDate)}&tripType=O&paxType=A-1_C-0_I-0&intl=false&cabinClass=E&lang=eng`;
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
  const gUrl = googleFlightsUrl(fromQuery, toQuery, date);
  const mmtBookingUrl = fromCode && toCode ? mmtUrl(fromCode, toCode, date) : gUrl;

  try {
    const response = await fetch(gUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'en-IN,en;q=0.9',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) throw new Error(`Google Flights returned HTTP ${response.status}`);
    const html = await response.text();
    const flights = parseGoogleFlightsHtml(html, fromCode || fromQuery, toCode || toQuery, date);
    return res.status(200).json({
      available: flights.length > 0,
      flights,
      source: 'Google Flights',
      bookingUrl: mmtBookingUrl,
      googleFlightsUrl: gUrl,
      updatedAt: new Date().toISOString(),
      reason: flights.length ? '' : 'No flights were returned for this route and date. Check MakeMyTrip or Google Flights below.',
    });
  } catch (error) {
    console.error('Live flight lookup failed:', error);
    return res.status(200).json({
      available: false,
      flights: [],
      source: '',
      bookingUrl: mmtBookingUrl,
      googleFlightsUrl: gUrl,
      updatedAt: null,
      reason: 'Flight search is temporarily unavailable. Use MakeMyTrip or Google Flights below.',
    });
  }
}
