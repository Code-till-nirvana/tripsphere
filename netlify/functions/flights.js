import handler from '../../api/flights.js';
import { bridgeNetlifyHandler } from './_bridge.js';

export default bridgeNetlifyHandler(handler, {
  defaultCacheControl: 'public, max-age=120, stale-while-revalidate=300',
  errorBody: { available: false, flights: [], reason: 'Flight search is temporarily unavailable.' },
});
