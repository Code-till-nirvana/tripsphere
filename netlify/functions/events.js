import handler from '../../api/events.js';
import { bridgeNetlifyHandler } from './_bridge.js';

export default bridgeNetlifyHandler(handler, {
  defaultCacheControl: 'no-store, max-age=0',
  errorBody: {
    live: false,
    events: [],
    source: 'Live event service unavailable',
    message: 'The live event service encountered an error. Please try again shortly.',
  },
});
