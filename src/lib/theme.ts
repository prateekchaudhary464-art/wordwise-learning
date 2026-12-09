import { useCallback, useSyncExternalStore } from "react";

export const THEME_STORAGE_KEY = "mynahwise-theme";
export const THEMES = ["light", "dark", "superdark"] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "light";

const THEME_EVENT = "mynahwise:theme";

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

/** Reads the saved theme; falls back to light when storage is empty, invalid or blocked. */
export function getStoredTheme(): Theme {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(raw) ? raw : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

/** Puts exactly one of .light / .dark / .superdark on <html>. */
export function applyTheme(theme: Theme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.remove(...THEMES);
  root.classList.add(theme);
  root.style.colorScheme = theme === "light" ? "light" : "dark";
}

/** Saves, applies and announces a new theme to every mounted switcher. */
export function setTheme(theme: Theme): void {
  if (!isTheme(theme)) return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked (private mode); the theme still applies for this visit.
  }
  applyTheme(theme);
  window.dispatchEvent(new Event(THEME_EVENT));
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent): void => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      applyTheme(getStoredTheme());
      onChange();
    }
  };
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Current theme plus a setter. Stays in sync across components and browser tabs. */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const theme = useSyncExternalStore(subscribe, getStoredTheme, () => DEFAULT_THEME);
  const update = useCallback((next: Theme) => setTheme(next), []);
  return [theme, update];
}

/**
 * Optional: paste into the root route's head() `scripts` to stop a light flash before React loads:
 * scripts: [{ children: THEME_INIT_SCRIPT }]
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"&&t!=="superdark")t="light";var r=document.documentElement;r.classList.remove("light","dark","superdark");r.classList.add(t);r.style.colorScheme=t==="light"?"light":"dark";}catch(e){}})();`;

// Apply the saved theme as soon as this module loads in the browser.
if (typeof document !== "undefined") {
  applyTheme(getStoredTheme());
}
