import handler from '../../api/fuel.js';

export default async function fuelFunction(request) {
  const url = new URL(request.url);
  let statusCode = 200;
  let body = {};
  const response = { status(code) { statusCode = code; return this; }, json(value) { body = value; } };
  try {
    await handler({ query: Object.fromEntries(url.searchParams.entries()) }, response);
    return Response.json(body, { status: statusCode, headers: { 'Cache-Control': 'public, max-age=900, stale-while-revalidate=1800' } });
  } catch (error) {
    console.error('Fuel lookup failed:', error);
    return Response.json({ available: false, prices: {}, reason: 'Fuel prices are temporarily unavailable.' }, { status: 500 });
  }
}

