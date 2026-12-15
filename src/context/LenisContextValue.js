import { createContext, useContext } from 'react';

export const LenisContext = createContext({ lenis: null, scrollTo: () => {} });

export function useLenis() {
  return useContext(LenisContext);
}
