import { useEffect, useState } from 'react';
import { getTheme, themeLabel, THEME_EVENT, type ThemeId } from '@/lib/theme';

/** VS Code-style status bar pinned to the bottom of every page. */
export default function StatusBar() {
  const [theme, setThemeState] = useState<ThemeId>('dark');
  const [online, setOnline] = useState(true);

  useEffect(() => {
    setThemeState(getTheme());
    setOnline(navigator.onLine);
    const onTheme = (e: Event) => setThemeState((e as CustomEvent<ThemeId>).detail);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener(THEME_EVENT, onTheme);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener(THEME_EVENT, onTheme);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return (
    <footer
      aria-label="Status bar"
      className="dev-only fixed inset-x-0 bottom-0 z-40 flex h-7 items-center justify-between border-t border-border bg-surface px-3 font-mono text-[11px] text-muted"
    >
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1.5 text-accent">
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
            <path d="M5 3.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm0 2.122a2.25 2.25 0 1 0-1.5 0v.878A2.25 2.25 0 0 0 5.75 8.5h1.5v2.128a2.251 2.251 0 1 0 1.5 0V8.5h1.5a2.25 2.25 0 0 0 2.25-2.25v-.878a2.25 2.25 0 1 0-1.5 0v.878a.75.75 0 0 1-.75.75h-4.5A.75.75 0 0 1 5 6.25v-.878Z" />
          </svg>
          main
        </span>
        <span>phase-3 · explore</span>
        <span className="hidden sm:inline">
          <span className={online ? 'text-green' : 'text-yellow'}>●</span> {online ? 'online' : 'offline'}
        </span>
      </div>
      <div className="flex items-center gap-4">
        <button
          type="button"
          className="hidden hover:text-text sm:inline"
          onClick={() => window.dispatchEvent(new CustomEvent('aix:palette-open'))}
        >
          <kbd>Ctrl K</kbd> search
        </button>
        <button
          type="button"
          className="hidden hover:text-text sm:inline"
          onClick={() => window.dispatchEvent(new CustomEvent('aix:shortcuts-open'))}
        >
          <kbd>?</kbd> keys
        </button>
        <span>{themeLabel(theme)}</span>
        <span className="hidden sm:inline">UTF-8</span>
      </div>
    </footer>
  );
}
