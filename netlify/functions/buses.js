import handler from '../../api/buses.js';

export default async function busesFunction(request) {
  const url = new URL(request.url);
  let statusCode = 200;
  let body = {};
  const response = { status(code) { statusCode = code; return this; }, json(value) { body = value; } };
  try {
    await handler({ query: Object.fromEntries(url.searchParams.entries()) }, response);
    return Response.json(body, { status: statusCode, headers: { 'Cache-Control': 'public, max-age=30, stale-while-revalidate=120' } });
  } catch (error) {
    console.error('Bus search failed:', error);
    return Response.json({ available: false, buses: [], reason: 'The bus search service is temporarily unavailable.' }, { status: 500 });
  }
}

