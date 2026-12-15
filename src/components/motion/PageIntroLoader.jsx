import { useEffect, useState } from 'react';
import { Compass } from 'lucide-react';

export default function PageIntroLoader() {
  const [state, setState] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        if (reduced || sessionStorage.getItem('tripsphere:intro-seen')) {
          return 'done';
        }
      }
    } catch {
      return 'done';
    }
    return 'showing';
  });

  useEffect(() => {
    if (state !== 'showing') return undefined;
    try {
      sessionStorage.setItem('tripsphere:intro-seen', '1');
    } catch {
      // ignore storage failure
    }
    const exitTimer = window.setTimeout(() => setState('exiting'), 720);
    const doneTimer = window.setTimeout(() => setState('done'), 1250);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [state]);

  if (state === 'done') return null;

  return (
    <div
      className={`ts-loader${state === 'exiting' ? ' exiting' : ''}`}
      aria-hidden="true"
    >
      <div className="ts-loader-inner">
        <div className="ts-loader-emblem">
          <Compass size={26} strokeWidth={1.6} />
        </div>
        <div className="ts-loader-wordmark">
          <span>TripSphere</span>
          <small>Atlas &amp; Journey Studio</small>
        </div>
        <div className="ts-loader-track">
          <span className="ts-loader-bar" />
        </div>
      </div>
    </div>
  );
}
