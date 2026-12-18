import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setMode } from '@/lib/mode';
import type { PaletteItem } from '@/lib/types';
import { getTheme, setTheme, THEMES, themeLabel } from '@/lib/theme';
import { clearList } from '@/lib/store';
import { toast } from './ui';

/**
 * Global ⌘K command palette + global keyboard shortcuts + "?" shortcuts overlay.
 * Mounted once in the Base layout.
 */

const RECENT_KEY = 'aix:recent';
const KIND_ICON: Record<PaletteItem['kind'], string> = { page: '→', tool: '●', card: '▤', action: '⚡' };
const KIND_LABEL: Record<PaletteItem['kind'], string> = { page: 'Pages', action: 'Actions', tool: 'Tools', card: 'Cards' };
const KIND_ORDER: PaletteItem['kind'][] = ['page', 'action', 'tool', 'card'];

function score(item: PaletteItem, q: string): number {
  if (!q) return 1;
  const title = item.title.toLowerCase();
  const hay = `${title} ${item.subtitle ?? ''} ${item.keywords ?? ''}`.toLowerCase();
  if (title === q) return 200;
  if (title.startsWith(q)) return 150 - title.length * 0.1;
  const at = title.indexOf(q);
  if (at >= 0) return 110 - at;
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.every((t) => hay.includes(t))) return 60;
  // subsequence on short titles only: "clcd" → "Claude Code"
  if (item.kind === 'card') return 0;
  let i = 0;
  for (const ch of title) if (ch === q[i]) i++;
  return i === q.length ? 20 : 0;
}

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
  } catch {
    return [];
  }
}

function isTyping(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null;
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}

export default function CommandPalette({ items }: { items: PaletteItem[] }) {
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const gPressed = useRef(0);

  const openPalette = useCallback((initial = '') => {
    setRecent(readRecent());
    setQuery(initial);
    setActive(0);
    setHelp(false);
    setOpen(true);
  }, []);

  // Mark the page so other keyboard handlers stand down while an overlay is open.
  useEffect(() => {
    if (open || help) document.body.dataset.overlay = open ? 'palette' : 'help';
    else delete document.body.dataset.overlay;
  }, [open, help]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  const runAction = useCallback((action: string) => {
    if (action === 'theme:cycle') {
      const i = THEMES.findIndex((t) => t.id === getTheme());
      const next = THEMES[(i + 1) % THEMES.length].id;
      setTheme(next);
      toast(`Theme: ${themeLabel(next)}`);
    } else if (action.startsWith('theme:')) {
      const id = action.slice(6) as (typeof THEMES)[number]['id'];
      setTheme(id);
      toast(`Theme: ${themeLabel(id)}`);
    } else if (action === 'terminal') {
      window.dispatchEvent(new CustomEvent('aix:terminal-toggle'));
    } else if (action === 'mode:dev' || action === 'mode:simple') {
      setMode(action === 'mode:dev' ? 'dev' : 'simple');
      toast(action === 'mode:dev' ? '</> Developer mode on' : '✓ Simple mode on');
    } else if (action === 'welcome') {
      window.dispatchEvent(new CustomEvent('aix:welcome-open'));
    } else if (action === 'shortcuts') {
      setHelp(true);
    } else if (action === 'feed:reset') {
      if (location.pathname.startsWith('/feed')) window.dispatchEvent(new CustomEvent('aix:feed-reset'));
      else {
        clearList('skipped');
        clearList('tried');
        toast('Feed reset: skipped and tried cards are back');
      }
    }
  }, []);

  const allItems = useMemo<PaletteItem[]>(
    () => [
      ...items,
      ...THEMES.map((t) => ({
        id: `action:theme:${t.id}`,
        kind: 'action' as const,
        title: `Theme: ${t.label}`,
        action: `theme:${t.id}`,
        keywords: 'color scheme',
      })),
    ],
    [items],
  );

  const results = useMemo(() => {
    let q = query.trim().toLowerCase();
    let pool = allItems;
    if (q.startsWith('>')) {
      pool = pool.filter((i) => i.kind === 'action' || i.kind === 'page');
      q = q.slice(1).trim();
    } else if (q.startsWith('@')) {
      pool = pool.filter((i) => i.kind === 'tool');
      q = q.slice(1).trim();
    } else if (q.startsWith('#')) {
      pool = pool.filter((i) => i.kind === 'card');
      q = q.slice(1).trim();
    }
    if (!q) {
      const recentItems = recent.map((id) => pool.find((i) => i.id === id)).filter(Boolean) as PaletteItem[];
      const rest = pool.filter((i) => (i.kind === 'page' || i.kind === 'action') && !recent.includes(i.id));
      return { recent: recentItems.slice(0, 5), list: rest.slice(0, 12) };
    }
    const scored = pool
      .map((i) => ({ i, s: score(i, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || KIND_ORDER.indexOf(a.i.kind) - KIND_ORDER.indexOf(b.i.kind))
      .slice(0, 40)
      .map((x) => x.i);
    const raw = query.trim().replace(/^[>@#]\s*/, '');
    scored.push({ id: `search:${raw}`, kind: 'action', title: `Search everything for "${raw}"`, subtitle: '/search', href: `/search?q=${encodeURIComponent(raw)}` });
    return { recent: [], list: scored };
  }, [allItems, query, recent]);

  const flat = [...results.recent, ...results.list];

  const choose = useCallback(
    (item: PaletteItem | undefined) => {
      if (!item) return;
      const next = [item.id, ...readRecent().filter((id) => id !== item.id)].slice(0, 8);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {}
      setOpen(false);
      if (item.action) runAction(item.action);
      else if (item.href) location.href = item.href;
    },
    [runAction],
  );

  // Global shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open ? setOpen(false) : openPalette();
        return;
      }
      if (open || help) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setOpen(false);
          setHelp(false);
        }
        return;
      }
      if (isTyping(e) || mod || e.altKey) return;

      if (e.key === '?') {
        e.preventDefault();
        setHelp(true);
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        const pageSearch = document.querySelector<HTMLInputElement>('[data-page-search]');
        pageSearch ? pageSearch.focus() : openPalette();
        return;
      }
      // "g" chords: g m → map, g f → feed, g c → content, g h → home
      const k = e.key.toLowerCase();
      if (k === 'g' && !e.shiftKey) {
        gPressed.current = Date.now();
        // Tell page-level handlers to ignore the next key of the chord.
        document.body.dataset.overlay = 'chord';
        window.setTimeout(() => {
          if (document.body.dataset.overlay === 'chord') delete document.body.dataset.overlay;
        }, 1000);
        return;
      }
      if (Date.now() - gPressed.current < 1000) {
        gPressed.current = 0;
        window.setTimeout(() => {
          if (document.body.dataset.overlay === 'chord') delete document.body.dataset.overlay;
        }, 0);
        const dest: Record<string, string> = { m: '/map', f: '/feed', r: '/free', b: '/battles', o: '/tools', d: '/compare', s: '/search', c: '/content', t: '/terminal', h: '/' };
        if (dest[k]) {
          e.preventDefault();
          location.href = dest[k];
        }
      }
    };
    const onOpen = () => openPalette();
    const onHelp = () => setHelp(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('aix:palette-open', onOpen);
    window.addEventListener('aix:shortcuts-open', onHelp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('aix:palette-open', onOpen);
      window.removeEventListener('aix:shortcuts-open', onHelp);
    };
  }, [open, help, openPalette]);

  // Keep the active row in view.
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const onInputKey = (e: React.KeyboardEvent) => {
    const down = e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n');
    const up = e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p');
    if (down) {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, flat.length - 1));
    } else if (up) {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(flat[active]);
    }
  };

  if (help) return <ShortcutsOverlay onClose={() => setHelp(false)} />;
  if (!open) return null;

  let index = -1;
  const groups: { label: string; items: PaletteItem[] }[] = [];
  if (results.recent.length) groups.push({ label: 'Recent', items: results.recent });
  for (const kind of KIND_ORDER) {
    const its = results.list.filter((i) => i.kind === kind);
    if (its.length) groups.push({ label: KIND_LABEL[kind], items: its });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[12vh] backdrop-blur-sm" onMouseDown={() => setOpen(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <span className="font-mono text-accent">❯</span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKey}
            placeholder="Search AI tools, news, free offers…"
            className="flex-1 bg-transparent text-sm text-text outline-none placeholder:text-muted"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={flat[active] ? `pal-${active}` : undefined}
            spellCheck={false}
          />
          <kbd>Esc</kbd>
        </div>

        <ul ref={listRef} id="palette-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
          {flat.length === 0 && <li className="px-3 py-6 text-center font-mono text-xs text-muted">no matches — try fewer letters</li>}
          {groups.map((g) => (
            <li key={g.label} role="presentation">
              <p className="px-3 pt-2 pb-1 font-mono text-[10px] tracking-wider text-muted uppercase">{g.label}</p>
              <ul role="presentation">
                {g.items.map((item) => {
                  index++;
                  const i = index;
                  return (
                    <li
                      key={`${g.label}-${item.id}`}
                      id={`pal-${i}`}
                      data-index={i}
                      role="option"
                      aria-selected={i === active}
                      onMouseMove={() => setActive(i)}
                      onClick={() => choose(item)}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm ${i === active ? 'bg-surface-2' : ''}`}
                    >
                      <span className={`w-4 text-center font-mono text-xs ${i === active ? 'text-accent' : 'text-muted'}`}>{KIND_ICON[item.kind]}</span>
                      <span className="min-w-0 flex-1 truncate">{item.title}</span>
                      {item.subtitle && <span className="shrink-0 truncate font-mono text-[11px] text-muted">{item.subtitle}</span>}
                      {i === active && <span className="font-mono text-[11px] text-muted">↵</span>}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-4 border-t border-border px-4 py-2 font-mono text-[10px] text-muted">
          <span>
            <kbd>↑↓</kbd> move
          </span>
          <span>
            <kbd>↵</kbd> open
          </span>
          <span className="dev-only">
            <code>&gt;</code> actions · <code>@</code> tools · <code>#</code> cards
          </span>
          <span className="ml-auto dev-only">
            <kbd>?</kbd> all shortcuts
          </span>
          <span className="simple-only">type a tool, a topic ("images", "free") or a question</span>
        </div>
      </div>
    </div>
  );
}

const SHORTCUTS: { group: string; keys: [string, string][] }[] = [
  {
    group: 'Everywhere',
    keys: [
      ['Ctrl K', 'command palette'],
      ['/', 'search (page filter or palette)'],
      ['?', 'this help'],
      ['G M', 'go to map'],
      ['G F', 'go to feed'],
      ['G R', 'go to free radar'],
      ['G B', 'go to battles'],
      ['G O', 'go to all tools'],
      ['G D', 'go to compare (diff)'],
      ['G S', 'go to search'],
      ['G C', 'go to content'],
      ['G T', 'go to terminal page'],
      ['`', 'drop-down terminal'],
      ['G H', 'go home'],
      ['Alt T', 'cycle theme'],
    ],
  },
  {
    group: 'Feed',
    keys: [
      ['→ / S', 'save card'],
      ['← / X / J', 'skip card'],
      ['↑ / T', 'mark tried'],
      ['U / K / Ctrl Z', 'undo'],
      ['C', 'copy snippet'],
      ['O', 'open source'],
      ['1–5', 'filter type'],
    ],
  },
  {
    group: 'Map',
    keys: [
      ['← ↑ ↓ →  or  H J K L', 'move between tools'],
      ['Enter', "swipe tool's cards"],
      ['1–8', 'jump to galaxy'],
      ['+ / −', 'zoom'],
      ['0', 'reset view'],
      ['P', 'pause orbits'],
      ['Esc', 'deselect / reset'],
    ],
  },
  {
    group: 'Palette prefixes',
    keys: [
      ['>', 'actions and pages'],
      ['@', 'tools only'],
      ['#', 'cards only'],
    ],
  },
];

function ShortcutsOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center">
          <h2 className="font-mono text-sm">
            <span className="text-accent">$</span> man explo-shortcuts
          </h2>
          <button onClick={onClose} className="ml-auto font-mono text-xs text-muted hover:text-text" autoFocus>
            close <kbd>Esc</kbd>
          </button>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          {SHORTCUTS.map((g) => (
            <section key={g.group}>
              <h3 className="mb-2 font-mono text-xs text-muted">// {g.group.toLowerCase()}</h3>
              <ul className="space-y-1.5 text-sm">
                {g.keys.map(([k, v]) => (
                  <li key={k} className="flex items-center justify-between gap-4">
                    <span className="text-muted">{v}</span>
                    <kbd>{k}</kbd>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
