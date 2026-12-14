import handler from '../../api/trains.js';
import { bridgeNetlifyHandler } from './_bridge.js';

export default bridgeNetlifyHandler(handler, {
  defaultCacheControl: 'public, max-age=30, stale-while-revalidate=120',
  errorBody: {
    live: false,
    fallback: true,
    trains: [],
    error: 'The train search service encountered an error. Please try again shortly.',
  },
});
