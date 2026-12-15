import handler from '../../api/fuel.js';
import { bridgeNetlifyHandler } from './_bridge.js';

export default bridgeNetlifyHandler(handler, {
  defaultCacheControl: 'public, max-age=900, stale-while-revalidate=1800',
  errorBody: { available: false, prices: {}, reason: 'Fuel prices are temporarily unavailable.' },
});
