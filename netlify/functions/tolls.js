import handler from '../../api/tolls.js';

export default async function tollsFunction(request) {
  let statusCode = 200;
  let body = {};
  const response = { status(code) { statusCode = code; return this; }, json(value) { body = value; } };
  try {
    await handler({ method: request.method, body: await request.json() }, response);
    return Response.json(body, { status: statusCode, headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=900' } });
  } catch (error) {
    console.error('Toll lookup failed:', error);
    return Response.json({ available: false, complete: false, plazas: [], total: null, reason: 'Toll information is temporarily unavailable.' }, { status: 500 });
  }
}

