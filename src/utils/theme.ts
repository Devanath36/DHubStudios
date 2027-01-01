export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'devtrack_theme';

export function getStoredTheme(): ThemeMode | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const value = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (value === 'light' || value === 'dark') {
        return value;
      }
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return null;
}

export function getSystemPreferredTheme(): ThemeMode {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // Ignore matchMedia errors
  }
  return 'light';
}

export function getInitialTheme(): ThemeMode {
  return getStoredTheme() ?? getSystemPreferredTheme();
}

export function applyTheme(theme: ThemeMode, persist: boolean = true): void {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    const isDark = theme === 'dark';
    root.classList.toggle('dark', isDark);
    root.style.colorScheme = isDark ? 'dark' : 'light';

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? '#020617' : '#ffffff');
    }
  }

  if (persist) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      }
    } catch {
      // Ignore storage write errors in restricted contexts
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('dhub-theme-change', { detail: theme }));
  }
}

export function toggleThemeValue(current: ThemeMode): ThemeMode {
  return current === 'dark' ? 'light' : 'dark';
}
