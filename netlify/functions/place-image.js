import handler from '../../api/place-image.js';
import { bridgeNetlifyHandler } from './_bridge.js';

export default bridgeNetlifyHandler(handler, {
  defaultCacheControl: 'public, max-age=3600, stale-while-revalidate=7200',
  errorBody: { available: false, candidates: [] },
});
