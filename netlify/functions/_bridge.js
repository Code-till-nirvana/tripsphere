export function bridgeNetlifyHandler(handler, { defaultCacheControl = 'public, max-age=60, stale-while-revalidate=180', errorBody = {}, errorStatus = 500, parsePostBody = false } = {}) {
  return async function netlifyFunction(request) {
    const url = new URL(request.url);
    const query = Object.fromEntries(url.searchParams.entries());
    let parsedBody = {};
    if (parsePostBody && request.method !== 'GET' && request.method !== 'HEAD') {
      try {
        parsedBody = await request.json();
      } catch {
        parsedBody = {};
      }
    }

    let statusCode = 200;
    const customHeaders = {};
    let payload = {};
    let sent = false;

    const response = {
      status(code) {
        statusCode = code;
        return this;
      },
      setHeader(name, value) {
        if (name && value !== undefined && value !== null) {
          customHeaders[name] = String(value);
        }
        return this;
      },
      json(value) {
        payload = value;
        sent = true;
        return this;
      },
      end(raw = '') {
        if (!sent) {
          try {
            payload = typeof raw === 'string' && raw.trim() ? JSON.parse(raw) : raw;
          } catch {
            payload = raw;
          }
          sent = true;
        }
        return this;
      },
    };

    try {
      await handler(
        {
          method: request.method || 'GET',
          query,
          body: parsedBody,
        },
        response,
      );
      const headers = {
        'Cache-Control': defaultCacheControl,
        ...customHeaders,
      };
      return Response.json(payload, { status: statusCode, headers });
    } catch (error) {
      console.error('Netlify bridge handler failed:', error);
      return Response.json(errorBody, {
        status: errorStatus,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      });
    }
  };
}
