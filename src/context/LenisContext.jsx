/* eslint-disable react/prop-types */
import { useCallback, useMemo } from 'react';
import { LenisContext } from './LenisContextValue';

export function LenisProvider({ children }) {
  const scrollTo = useCallback((target) => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const behavior = reduced ? 'auto' : 'smooth';

    if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior });
    } else if (typeof target === 'string') {
      const el = document.querySelector(target);
      el?.scrollIntoView({ behavior });
    } else if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior });
    }
  }, []);

  const value = useMemo(() => ({ lenis: null, scrollTo }), [scrollTo]);

  return <LenisContext.Provider value={value}>{children}</LenisContext.Provider>;
}
