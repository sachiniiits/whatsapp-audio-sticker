import { useState } from 'react';

const KEY = 'ss-theme';
const BAR_COLOR = { light: '#f6f4f0', dark: '#121212' };

const currentTheme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

function setThemeNow(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[theme]);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* private mode */
  }
}

/**
 * Switch theme with a subtle cross-fade. View Transitions fade everything at once, including
 * the doodle background; other browsers get a short colour transition; Reduce Motion is instant.
 */
function applyTheme(theme) {
  const root = document.documentElement;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    setThemeNow(theme);
    return;
  }
  if (document.startViewTransition) {
    document.startViewTransition(() => setThemeNow(theme));
    return;
  }
  root.classList.add('theme-fading');
  setThemeNow(theme);
  clearTimeout(applyTheme.timer);
  applyTheme.timer = setTimeout(() => root.classList.remove('theme-fading'), 400);
}

const SunIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M4.6 4.6L6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" />
  </svg>
);
const MoonIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </svg>
);

/** One tap flips between light and dark. Shows the theme you'll switch to. */
export default function ThemeToggle({ className = '' }) {
  const [theme, setTheme] = useState(currentTheme);
  const next = theme === 'dark' ? 'light' : 'dark';

  function toggle() {
    applyTheme(next);
    setTheme(next);
  }

  return (
    <button type="button" className={`theme-toggle ${className}`} onClick={toggle} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}>
      <span className="theme-icon" key={next}>
        {next === 'dark' ? <MoonIcon /> : <SunIcon />}
      </span>
    </button>
  );
}
