// Dark / light theme. Follows the system until the user picks one; the pick is kept in localStorage.
const KEY = 'postclock-theme';
type Theme = 'dark' | 'light';

const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

function saved(): Theme | null {
  try {
    const t = localStorage.getItem(KEY);
    return t === 'dark' || t === 'light' ? t : null;
  } catch {
    return null;
  }
}

export function currentTheme(): Theme {
  return saved() ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
}

export function applyTheme() {
  const t = currentTheme();
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', t);
}

export function toggleTheme() {
  const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* private mode: still switch for this visit */
  }
  document.documentElement.dataset.theme = next;
  applyTheme();
}

/** Icon for the button: shows the theme you would switch to. */
export function themeIcon(): string {
  return currentTheme() === 'dark' ? SUN : MOON;
}

export function watchSystemTheme(cb: () => void) {
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    if (!saved()) {
      applyTheme();
      cb();
    }
  });
}
