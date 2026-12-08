import handler from '../../api/place-image.js';

export default async function placeImageFunction(request) {
  const url = new URL(request.url);
  let statusCode = 200;
  let body = {};
  const response = { status(code) { statusCode = code; return this; }, json(value) { body = value; } };
  try {
    await handler({ query: Object.fromEntries(url.searchParams.entries()) }, response);
    return Response.json(body, { status: statusCode, headers: { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=7200' } });
  } catch (error) {
    console.error('Place image lookup failed:', error);
    return Response.json({ available: false, candidates: [] }, { status: 500 });
  }
}
