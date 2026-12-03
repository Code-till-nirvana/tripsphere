/* global process */
export default async function handler(req, res) {
  const { origin = '', destination = '', date = '', returnDate = '' } = req.query || {};
  if (!origin.trim() || !destination.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ available: false, flights: [], error: 'Provide origin, destination and a valid departure date.' });
  const endpoint = process.env.FLIGHT_SEARCH_API_URL;
  if (!endpoint) return res.status(200).json({ available: false, flights: [], source: '', updatedAt: null, reason: 'No live flight-fare provider is configured.' });
  try {
    const url = new URL(endpoint);
    for (const [key, value] of Object.entries({ origin, destination, date, returnDate })) if (value) url.searchParams.set(key, value);
    const headers = { Accept: 'application/json' };
    if (process.env.FLIGHT_SEARCH_API_KEY) headers.Authorization = `Bearer ${process.env.FLIGHT_SEARCH_API_KEY}`;
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`Provider returned ${response.status}`);
    const data = await response.json();
    const flights = (Array.isArray(data.flights) ? data.flights : []).map((flight, index) => ({
      id: String(flight.id || flight.flightNumber || index), airline: String(flight.airline || ''), flightNumber: String(flight.flightNumber || ''),
      departure: String(flight.departure || ''), arrival: String(flight.arrival || ''), durationMinutes: Number(flight.durationMinutes) || null,
      stops: flight.stops !== null && flight.stops !== undefined && Number.isFinite(Number(flight.stops)) ? Number(flight.stops) : null, price: Number.isFinite(Number(flight.price)) && Number(flight.price) > 0 ? Number(flight.price) : null,
      baggage: String(flight.baggage || ''), bookingUrl: String(flight.bookingUrl || '')
    }));
    return res.status(200).json({ available: flights.length > 0, flights, source: data.source || '', updatedAt: data.updatedAt || null, reason: flights.length ? '' : 'The configured provider returned no matching flights.' });
  } catch (error) {
    console.error('Flight search provider failed:', error);
    return res.status(200).json({ available: false, flights: [], source: '', updatedAt: null, reason: 'Flight search is temporarily unavailable from the configured provider.' });
  }
}

