import { useEffect, useRef, useState } from 'react';
import { getTheme, setTheme, THEMES, THEME_EVENT, type ThemeId } from '@/lib/theme';

/** Theme picker with swatches. Shortcut: Alt+T cycles themes. */
export default function ThemeSwitcher() {
  const [current, setCurrent] = useState<ThemeId>('dark');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCurrent(getTheme());
    const onTheme = (e: Event) => setCurrent((e as CustomEvent<ThemeId>).detail);
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        const i = THEMES.findIndex((t) => t.id === getTheme());
        setTheme(THEMES[(i + 1) % THEMES.length].id);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener(THEME_EVENT, onTheme);
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener(THEME_EVENT, onTheme);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, []);

  const active = THEMES.find((t) => t.id === current) ?? THEMES[0];

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Colour theme: ${active.label}`}
        title="Colour theme"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-2 font-mono text-xs text-muted transition hover:border-accent hover:text-text"
      >
        <Swatch colors={active.swatch} />
        <span className="dev-only hidden lg:inline">{active.label}</span>
        <kbd className="hidden md:inline">Alt+T</kbd>
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label="Theme"
          className="absolute right-0 z-50 mt-2 w-52 overflow-hidden rounded-xl border border-border bg-surface p-1 shadow-2xl"
        >
          {THEMES.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                role="option"
                aria-selected={t.id === current}
                onClick={() => {
                  setTheme(t.id);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left font-mono text-xs transition hover:bg-surface-2 ${
                  t.id === current ? 'text-accent' : 'text-text'
                }`}
              >
                <Swatch colors={t.swatch} />
                {t.label}
                {t.id === current && <span className="ml-auto">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Swatch({ colors }: { colors: readonly string[] }) {
  return (
    <span aria-hidden="true" className="flex overflow-hidden rounded-full border border-border">
      {colors.map((c) => (
        <span key={c} className="h-3 w-2" style={{ background: c }} />
      ))}
    </span>
  );
}
