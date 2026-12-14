import handler from '../../api/route.js';
import { bridgeNetlifyHandler } from './_bridge.js';

export default bridgeNetlifyHandler(handler, {
  defaultCacheControl: 'public, max-age=30, stale-while-revalidate=120',
  errorBody: { code: 'Unavailable', routes: [], error: 'Road routing is temporarily unavailable.' },
  errorStatus: 502,
});
