import React, { createContext, useContext, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';

type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: (event?: React.MouseEvent<HTMLElement>) => void;
  setTheme: (theme: Theme) => void;
}

const STORAGE_KEY = 'theme_preference';

/** Liquid wipe: long enough to read as water, short enough to feel instant. */
const WIPE_MS = 760;
const WIPE_EASING = 'cubic-bezier(0.19, 1, 0.22, 1)';

type ViewTransition = {
  ready: Promise<void>;
  finished: Promise<void>;
};

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => ViewTransition;
};

const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  toggleTheme: () => {},
  setTheme: () => {},
});

/**
 * `data-theme` on <html> is the only theme sink. Every token block and
 * component style reads it, and index.html sets it before first paint.
 */
const applyTheme = (theme: Theme) => {
  document.documentElement.dataset.theme = theme;
};

const persistTheme = (theme: Theme) => {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage blocked (private mode) — the in-session theme still works.
  }
};

const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const readInitialTheme = (): Theme => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // ignore
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

/** Newest wipe wins: a second toggle cancels the first instead of racing it. */
let wipeGeneration = 0;
let runningWipe: Animation | null = null;

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(readInitialTheme);

  // Layout effect: the palette is on the document before paint, and therefore
  // before startViewTransition takes its "new" snapshot.
  useLayoutEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = (next: Theme) => {
    persistTheme(next);
    setThemeState(next);
  };

  /**
   * Reveals the incoming palette as a circle blooming from the toggle button and
   * spreading to the farthest corner — a water ripple rather than a cross-fade.
   * Falls back to an instant swap without view transitions or with reduced motion.
   */
  const toggleTheme = (event?: React.MouseEvent<HTMLElement>) => {
    const next: Theme = theme === 'light' ? 'dark' : 'light';
    const doc = document as ViewTransitionDocument;

    if (!doc.startViewTransition || prefersReducedMotion()) {
      setTheme(next);
      return;
    }

    // Always bloom from the toggle itself: keyboard activation gives 0,0 pointer
    // coordinates, and a pointer click is never meaningfully off the button.
    const rect = event?.currentTarget?.getBoundingClientRect();
    const origin =
      rect && rect.width > 0
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : { x: window.innerWidth - 40, y: 40 };

    // Distance to the farthest corner, so no part of the page is left behind.
    const radius = Math.hypot(
      Math.max(origin.x, window.innerWidth - origin.x),
      Math.max(origin.y, window.innerHeight - origin.y)
    );

    persistTheme(next);

    wipeGeneration += 1;
    const generation = wipeGeneration;
    // Cancelling first lets the old snapshot capture the current palette at full
    // size, so a rapid second toggle restarts cleanly instead of flashing.
    runningWipe?.cancel();
    runningWipe = null;

    let transition: ViewTransition;
    try {
      transition = doc.startViewTransition(() => {
        // Commit synchronously so the "new" snapshot is already the new palette.
        flushSync(() => setThemeState(next));
      });
    } catch {
      setTheme(next);
      return;
    }

    transition.ready
      .then(() => {
        if (generation !== wipeGeneration) return; // superseded by a newer toggle
        runningWipe = document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${origin.x}px ${origin.y}px)`,
              `circle(${radius}px at ${origin.x}px ${origin.y}px)`,
            ],
          },
          {
            duration: WIPE_MS,
            easing: WIPE_EASING,
            fill: 'both',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {
        // Skipped or unsupported: flushSync already applied the palette.
      });
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
