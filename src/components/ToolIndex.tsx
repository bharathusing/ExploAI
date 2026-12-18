import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, CATEGORY_HINTS, CATEGORY_LABELS } from '@/lib/constants';
import type { ToolView } from '@/lib/types';
import { ToolMark } from './ui';

type T = Pick<ToolView, 'id' | 'name' | 'category' | 'tagline' | 'vendor' | 'tags' | 'openSource' | 'pricing' | 'cardCount' | 'newCount' | 'freeCount'>;
type Sort = 'name' | 'cards' | 'new';

/** Filterable, keyboard-driven index of every tool. State lives in the URL. */
export default function ToolIndex({ tools }: { tools: T[] }) {
  const [q, setQ] = useState('');
  const [free, setFree] = useState(false);
  const [oss, setOss] = useState(false);
  const [sort, setSort] = useState<Sort>('name');
  const [focus, setFocus] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    setQ(p.get('q') ?? '');
    setFree(p.has('free'));
    setOss(p.has('oss'));
    const s = p.get('sort');
    if (s === 'cards' || s === 'new') setSort(s);
  }, []);

  useEffect(() => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (free) p.set('free', '');
    if (oss) p.set('oss', '');
    if (sort !== 'name') p.set('sort', sort);
    const qs = p.toString().replace(/=(&|$)/g, '$1');
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }, [q, free, oss, sort]);

  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    const out = tools.filter(
      (t) =>
        (!free || t.pricing.freeTier) &&
        (!oss || t.openSource) &&
        (!k || [t.name, t.id, t.vendor, t.tagline, t.tags.join(' '), CATEGORY_LABELS[t.category]].join(' ').toLowerCase().includes(k)),
    );
    if (sort === 'cards') out.sort((a, b) => b.cardCount - a.cardCount);
    if (sort === 'new') out.sort((a, b) => b.newCount - a.newCount || b.cardCount - a.cardCount);
    return out;
  }, [tools, q, free, oss, sort]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.body.dataset.overlay) return;
      const inInput = (e.target as HTMLElement).tagName === 'INPUT';
      if (inInput && e.key !== 'ArrowDown' && e.key !== 'Escape') return;
      const go = (i: number) => {
        e.preventDefault();
        const n = Math.max(0, Math.min(list.length - 1, i));
        setFocus(n);
        linkRefs.current[n]?.focus();
      };
      if (e.key === 'Escape' && inInput) return void (q ? setQ('') : inputRef.current?.blur());
      if (e.key === 'j' || e.key === 'ArrowDown') go(focus + 1);
      else if (e.key === 'k' || e.key === 'ArrowUp') go(focus <= 0 ? 0 : focus - 1);
      else if (e.key === 'f') setFree((v) => !v);
      else if (e.key === 'o') setOss((v) => !v);
      else if (e.key === 'n') setSort((s) => (s === 'name' ? 'cards' : s === 'cards' ? 'new' : 'name'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [list, focus, q]);

  const grouped = sort === 'name';
  let idx = -1;
  const renderTool = (t: T) => {
    const i = ++idx;
    return (
      <li key={t.id}>
        <a
          ref={(el) => {
            linkRefs.current[i] = el;
          }}
          href={`/tools/${t.id}`}
          onFocus={() => setFocus(i)}
          className={`flex h-full items-start gap-3 rounded-xl border bg-surface p-3 transition outline-none hover:border-accent ${focus === i ? 'border-accent ring-1 ring-accent/40' : 'border-border'}`}
        >
          <ToolMark name={t.name} category={t.category} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="truncate font-semibold">{t.name}</span>
              {t.newCount > 0 && <span className="planet-pulse h-1.5 w-1.5 shrink-0 rounded-full bg-accent" title="new in the last 30 days" />}
            </span>
            <span className="mt-0.5 line-clamp-2 text-xs text-muted">{t.tagline}</span>
            <span className="mt-1.5 flex gap-2 font-mono text-[10px] text-muted">
              {t.pricing.freeTier && <span className="text-green">free</span>}
              {t.openSource && <span className="text-green">oss</span>}
              <span>{t.cardCount} updates</span>
              {t.freeCount > 0 && <span>{t.freeCount} free option{t.freeCount > 1 ? 's' : ''}</span>}
            </span>
          </span>
        </a>
      </li>
    );
  };

  const chip = (on: boolean, label: string, key: string, onClick: () => void) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-md border px-2.5 py-1 font-mono text-xs transition ${on ? 'border-green bg-green/10 text-green' : 'border-border text-muted hover:text-text'}`}
    >
      {label} <kbd className="ml-1">{key}</kbd>
    </button>
  );

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <label className="flex min-w-60 flex-1 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 font-mono text-sm focus-within:border-accent">
          <span className="text-accent" aria-hidden="true">🔎</span>
          <span className="sr-only">Filter tools</span>
          <input
            ref={inputRef}
            data-page-search
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setFocus(-1);
            }}
            placeholder="Find a tool: name, company or topic…"
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
          />
          <span className="text-xs text-muted">{list.length}</span>
        </label>
        {chip(free, 'free tier', 'F', () => setFree((v) => !v))}
        {chip(oss, 'open source', 'O', () => setOss((v) => !v))}
        <button
          type="button"
          onClick={() => setSort((s) => (s === 'name' ? 'cards' : s === 'cards' ? 'new' : 'name'))}
          className="rounded-md border border-border px-2.5 py-1 font-mono text-xs text-muted hover:text-text"
        >
          sort: <span className="text-text">{sort === 'name' ? 'A–Z' : sort === 'cards' ? 'most updates' : 'newest'}</span> <kbd className="ml-1">N</kbd>
        </button>
      </div>

      {list.length === 0 && (
        <p className="rounded-xl border border-dashed border-border p-6 font-mono text-sm text-muted">
          No tools match. <button className="text-accent hover:underline" onClick={() => { setQ(''); setFree(false); setOss(false); }}>reset filters</button>
        </p>
      )}

      {grouped ? (
        CATEGORIES.map((cat, gi) => {
          const items = list.filter((t) => t.category === cat);
          if (!items.length) return null;
          return (
            <section key={cat} className="mb-8" aria-labelledby={`g-${cat}`}>
              <h2 id={`g-${cat}`} className="mb-3 flex items-center gap-2 font-mono text-sm">
                <span style={{ color: `var(--cat-${cat})` }}>●</span>
                <span>{CATEGORY_LABELS[cat]}</span>
                <span className="text-muted">({items.length})</span>
                <a href={`/map?galaxy=${gi + 1}`} className="ml-auto text-xs text-muted hover:text-accent">
                  see on map →
                </a>
              </h2>
              <p className="-mt-1 mb-3 text-sm text-muted">{CATEGORY_HINTS[cat]}</p>
              <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{items.map(renderTool)}</ul>
            </section>
          );
        })
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{list.map(renderTool)}</ul>
      )}
    </div>
  );
}
