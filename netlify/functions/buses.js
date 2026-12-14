import handler from '../../api/buses.js';
import { bridgeNetlifyHandler } from './_bridge.js';

export default bridgeNetlifyHandler(handler, {
  defaultCacheControl: 'public, max-age=30, stale-while-revalidate=120',
  errorBody: { available: false, buses: [], reason: 'The bus search service is temporarily unavailable.' },
});
