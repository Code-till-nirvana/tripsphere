import handler from '../../api/tolls.js';
import { bridgeNetlifyHandler } from './_bridge.js';

export default bridgeNetlifyHandler(handler, {
  defaultCacheControl: 'public, max-age=300, stale-while-revalidate=900',
  errorBody: {
    available: false,
    complete: false,
    plazas: [],
    total: null,
    reason: 'Toll information is temporarily unavailable.',
  },
  parsePostBody: true,
});
