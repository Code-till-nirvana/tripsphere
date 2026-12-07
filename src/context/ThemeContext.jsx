/* eslint-disable react/prop-types, react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';

const ThemeContext = createContext({
  theme: 'light',
  toggleTheme: () => {},
  motionEnabled: true,
  toggleMotion: () => {},
});

const STORAGE_KEY = 'tripsphere:theme';
const MOTION_KEY = 'tripsphere:motion';

function readInitialTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage failures
  }
  return 'light';
}

function readInitialMotion() {
  try {
    const saved = localStorage.getItem(MOTION_KEY);
    if (saved === 'off') return false;
    if (saved === 'on') return true;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      return false;
    }
  } catch {
    // ignore storage failures
  }
  return true;
}

function applyThemeAttributes(theme) {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.classList.toggle('dark', theme === 'dark');
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(readInitialTheme);
  const [motionEnabled, setMotionEnabled] = useState(readInitialMotion);

  useEffect(() => {
    applyThemeAttributes(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-motion', motionEnabled ? 'on' : 'off');
  }, [motionEnabled]);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq?.addEventListener) return undefined;
    const onChange = (e) => {
      try {
        if (!localStorage.getItem(MOTION_KEY)) {
          setMotionEnabled(!e.matches);
        }
      } catch {
        setMotionEnabled(!e.matches);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const toggleTheme = useCallback(
    (event) => {
      const nextTheme = theme === 'dark' ? 'light' : 'dark';
      const prefersReduced =
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || !motionEnabled;

      if (prefersReduced || typeof document.startViewTransition !== 'function') {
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
    [theme, motionEnabled]
  );

  const toggleMotion = useCallback(() => {
    setMotionEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MOTION_KEY, next ? 'on' : 'off');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ theme, toggleTheme, motionEnabled, toggleMotion }),
    [theme, toggleTheme, motionEnabled, toggleMotion]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
