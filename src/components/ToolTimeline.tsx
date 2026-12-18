import { useEffect, useMemo, useRef, useState } from 'react';
import type { CardView } from '@/lib/types';
import { toggle, useList } from '@/lib/store';
import FeatureCard from './FeatureCard';
import { Badge, copyText, toast } from './ui';

const TYPES = ['all', 'news', 'feature', 'tip', 'free'] as const;
type TypeFilter = (typeof TYPES)[number];

/** git log --graph style timeline of a tool's cards. Click or Enter expands a card inline. */
export default function ToolTimeline({ cards }: { cards: CardView[] }) {
  const [type, setType] = useState<TypeFilter>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [focus, setFocus] = useState(0);
  const saved = useList('saved');
  const tried = useList('tried');
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const list = useMemo(() => (type === 'all' ? cards : cards.filter((c) => c.type === type)), [cards, type]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.body.dataset.overlay) return;
      const el = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
      const cur = list[focus];
      const move = (d: number) => {
        e.preventDefault();
        const i = Math.max(0, Math.min(list.length - 1, focus + d));
        setFocus(i);
        rowRefs.current[i]?.focus();
      };
      switch (e.key) {
        case 'j':
          return move(1);
        case 'k':
          return move(-1);
        case 'Enter':
          if (cur && el.tagName !== 'BUTTON' && el.tagName !== 'A') setOpen((o) => (o === cur.id ? null : cur.id));
          return;
        case 's':
          if (cur) {
            toggle('saved', cur.id);
            toast(saved.includes(cur.id) ? 'Removed from saved' : '★ Saved');
          }
          return;
        case 'c':
          if (cur?.tryIt) copyText(cur.tryIt.code, 'Snippet copied');
          return;
        case 'Escape':
          setOpen(null);
          return;
      }
      const n = Number(e.key);
      if (n >= 1 && n <= TYPES.length) {
        setType(TYPES[n - 1]);
        setFocus(0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [list, focus, saved]);

  const counts = useMemo(() => Object.fromEntries(TYPES.map((t) => [t, t === 'all' ? cards.length : cards.filter((c) => c.type === t).length])), [cards]);

  if (!cards.length) {
    return (
      <p className="rounded-xl border border-dashed border-border p-6 font-mono text-sm text-muted">
        <span className="text-yellow">No updates yet</span> for this tool. Know something new?{' '}
        <a className="text-accent hover:underline" href="https://github.com/bharathusing/ExploAI/tree/main/content/cards" target="_blank" rel="noopener">
          suggest it on GitHub
        </a>
        .
      </p>
    );
  }

  return (
    <div>
      <div role="tablist" aria-label="Filter by type" className="mb-4 flex flex-wrap gap-1.5 font-mono text-xs">
        {TYPES.map((t, i) =>
          counts[t] || t === 'all' ? (
            <button
              key={t}
              role="tab"
              aria-selected={type === t}
              onClick={() => {
                setType(t);
                setFocus(0);
              }}
              className={`rounded-md border px-2.5 py-1 transition ${type === t ? 'border-accent bg-accent/10 text-text' : 'border-border text-muted hover:text-text'}`}
            >
              {t} <span className="text-muted">{counts[t]}</span> <kbd className="ml-1 hidden sm:inline">{i + 1}</kbd>
            </button>
          ) : null,
        )}
        <span className="dev-only ml-auto hidden self-center text-muted sm:block">
          <kbd>J</kbd>/<kbd>K</kbd> move · <kbd>Enter</kbd> expand · <kbd>S</kbd> save · <kbd>C</kbd> copy
        </span>
      </div>

      <ol className="relative">
        {list.map((c, i) => {
          const isOpen = open === c.id;
          const isLast = i === list.length - 1;
          return (
            <li key={c.id} className="relative min-w-0 pl-8">
              {/* graph line + commit dot */}
              {!isLast && <span aria-hidden="true" className="absolute top-5 bottom-0 left-[11px] w-px bg-border" />}
              <span
                aria-hidden="true"
                className={`absolute top-[13px] left-[6px] h-3 w-3 rounded-full border-2 ${c.isNew ? 'border-accent bg-accent shadow-[0_0_10px_var(--accent)]' : c.type === 'news' ? 'border-accent-2 bg-bg' : 'border-muted bg-bg'}`}
              />
              <button
                ref={(el) => {
                  rowRefs.current[i] = el;
                }}
                type="button"
                aria-expanded={isOpen}
                onFocus={() => setFocus(i)}
                onClick={() => setOpen(isOpen ? null : c.id)}
                className={`group flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 rounded-lg px-2 py-2 text-left font-mono text-sm transition outline-none ${focus === i ? 'bg-surface-2/70 ring-1 ring-accent/40' : 'hover:bg-surface-2/50'}`}
              >
                <span className="text-yellow">{c.publishedOn ?? c.id.slice(0, 7)}</span>
                <span className="text-accent-2">{c.type}</span>
                <span className="font-sans font-medium text-text group-hover:text-accent">{c.title}</span>
                {c.isNew && <Badge kind="new">new</Badge>}
                {c.badges.includes('breaking') && <Badge kind="breaking">breaking</Badge>}
                <span className="ml-auto text-xs text-muted">
                  {saved.includes(c.id) && <span className="text-green">★ </span>}
                  {tried.includes(c.id) && <span className="text-green">✓ tried </span>}
                  {isOpen ? '▾' : '▸'}
                </span>
              </button>
              {isOpen && (
                <div className="mt-1 mb-4 max-h-[640px]">
                  <FeatureCard
                    card={c}
                    saved={saved.includes(c.id)}
                    tried={tried.includes(c.id)}
                    onSave={() => toggle('saved', c.id)}
                    onTried={() => toggle('tried', c.id)}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
