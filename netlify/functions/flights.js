import handler from '../../api/flights.js';

export default async function flightsFunction(request) {
  const url = new URL(request.url);
  let statusCode = 200;
  let body = {};
  const response = { status(code) { statusCode = code; return this; }, json(value) { body = value; } };
  try {
    await handler({ query: Object.fromEntries(url.searchParams.entries()) }, response);
    return Response.json(body, { status: statusCode, headers: { 'Cache-Control': 'public, max-age=120, stale-while-revalidate=300' } });
  } catch (error) {
    console.error('Flight search failed:', error);
    return Response.json({ available: false, flights: [], reason: 'Flight search is temporarily unavailable.' }, { status: 500 });
  }
}

