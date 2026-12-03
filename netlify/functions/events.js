import handler from '../../api/events.js';

export default async function eventsFunction(request) {
  const url = new URL(request.url);
  const query = Object.fromEntries(url.searchParams.entries());

  let statusCode = 200;
  let body = {};

  const response = {
    status(code) {
      statusCode = code;
      return this;
    },
    setHeader() {},
    json(payload) {
      body = payload;
    },
    end(payload = '') {
      try {
        body = JSON.parse(payload);
      } catch {
        body = payload;
      }
    },
  };

  try {
    await handler({ query }, response);
    return Response.json(body, {
      status: statusCode,
      // Event listings are date-sensitive and assembled from changing providers.
      // Avoid serving a stale, shorter listing after a user refreshes the trip page.
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
  } catch (error) {
    console.error('Events function failed:', error);
    return Response.json(
      { live: false, events: [], source: 'Live event service unavailable', message: 'The live event service encountered an error. Please try again shortly.' },
      { status: 500 },
    );
  }
}

