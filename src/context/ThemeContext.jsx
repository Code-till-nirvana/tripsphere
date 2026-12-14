/* eslint-disable react/prop-types, react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';

const ThemeContext = createContext({
  theme: 'light',
  toggleTheme: () => {},
  motionEnabled: true,
});

const STORAGE_KEY = 'tripsphere:theme';

function readInitialTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage failures
  }
  return 'light';
}

function readReducedMotion() {
  try {
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  } catch {
    return false;
  }
}

function applyThemeAttributes(theme) {
  const root = document.documentElement;
  if (root.getAttribute('data-theme') !== theme) {
    root.setAttribute('data-theme', theme);
  }
  const wantDark = theme === 'dark';
  if (root.classList.contains('dark') !== wantDark) {
    root.classList.toggle('dark', wantDark);
  }
  try {
    if (localStorage.getItem(STORAGE_KEY) !== theme) {
      localStorage.setItem(STORAGE_KEY, theme);
    }
  } catch {
    // ignore
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(readInitialTheme);
  const [reducedMotion, setReducedMotion] = useState(readReducedMotion);

  const motionEnabled = !reducedMotion;

  useEffect(() => {
    applyThemeAttributes(theme);
  }, [theme]);

  useEffect(() => {
    const target = motionEnabled ? 'on' : 'off';
    if (document.documentElement.getAttribute('data-motion') !== target) {
      document.documentElement.setAttribute('data-motion', target);
    }
  }, [motionEnabled]);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq?.addEventListener) return undefined;
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const toggleTheme = useCallback(
    (event) => {
      const nextTheme = theme === 'dark' ? 'light' : 'dark';

      if (reducedMotion || typeof document.startViewTransition !== 'function') {
        setTheme(nextTheme);
        return;
      }

      const rect = event?.currentTarget?.getBoundingClientRect?.();
      const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 120;
      const y = rect ? rect.top + rect.height / 2 : 36;
      const maxRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      document.documentElement.style.setProperty('--ts-vt-x', `${Math.round(x)}px`);
      document.documentElement.style.setProperty('--ts-vt-y', `${Math.round(y)}px`);
      document.documentElement.style.setProperty('--ts-vt-r', `${Math.ceil(maxRadius)}px`);
      document.documentElement.setAttribute('data-vt-dir', nextTheme);

      const transition = document.startViewTransition(() => {
        flushSync(() => {
          setTheme(nextTheme);
          applyThemeAttributes(nextTheme);
        });
      });

      transition.finished
        .catch(() => {})
        .finally(() => {
          if (document.documentElement.getAttribute('data-vt-dir') === nextTheme) {
            document.documentElement.removeAttribute('data-vt-dir');
          }
        });
    },
    [theme, reducedMotion]
  );

  const value = useMemo(
    () => ({ theme, toggleTheme, motionEnabled }),
    [theme, toggleTheme, motionEnabled]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
