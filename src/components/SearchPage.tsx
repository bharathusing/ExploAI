import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CATEGORY_LABELS } from '@/lib/constants';
import type { TermData } from '@/lib/terminal/engine';
import { ToolMark } from './ui';

type Kind = 'tool' | 'card' | 'free' | 'battle';
type Hit = { kind: Kind; id: string; title: string; sub: string; body: string; href: string; score: number; category?: string };
const KINDS: { k: Kind | 'all'; label: string }[] = [
  { k: 'all', label: 'all' },
  { k: 'tool', label: 'tools' },
  { k: 'card', label: 'updates' },
  { k: 'free', label: 'free' },
  { k: 'battle', label: 'comparisons' },
];

const KIND_NAME: Record<Kind, string> = { tool: 'tool', card: 'update', free: 'free', battle: 'compare' };

let dataPromise: Promise<TermData> | undefined;
const load = () => (dataPromise ??= fetch('/api/explore.json').then((r) => r.json()));

/** Score a document: every query term must appear; title hits weigh most. */
function score(terms: string[], title: string, rest: string) {
  const t = title.toLowerCase();
  const r = rest.toLowerCase();
  let s = 0;
  for (const term of terms) {
    if (t === term) s += 30;
    else if (t.startsWith(term)) s += 18;
    else if (new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t)) s += 12;
    else if (t.includes(term)) s += 8;
    else if (r.includes(term)) s += 3;
    else return 0;
  }
  return s;
}

function highlight(text: string, terms: string[]): ReactNode {
  if (!terms.length) return text;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="rounded bg-yellow/25 px-0.5 text-text">{part}</mark> : <Fragment key={i}>{part}</Fragment>));
}

/** Snippet around the first match so you see why it matched. */
function excerpt(text: string, terms: string[], len = 160) {
  const lower = text.toLowerCase();
  const at = Math.min(...terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0), Infinity);
  if (!Number.isFinite(at) || at < 60) return text.length > len ? text.slice(0, len) + '…' : text;
  const start = Math.max(0, at - 50);
  return '…' + text.slice(start, start + len) + (start + len < text.length ? '…' : '');
}

export default function SearchPage() {
  const [data, setData] = useState<TermData | null>(null);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    setQ(p.get('q') ?? '');
    const k = p.get('type');
    if (KINDS.some((x) => x.k === k)) setKind(k as Kind);
    load().then(setData);
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (kind !== 'all') p.set('type', kind);
    history.replaceState(null, '', p.toString() ? `?${p}` : location.pathname);
    setSel(0);
  }, [q, kind]);

  const terms = useMemo(() => q.toLowerCase().split(/\s+/).filter((t) => t.length > 0), [q]);

  const hits = useMemo<Hit[]>(() => {
    if (!data || !terms.length) return [];
    const toolName = (id: string) => data.tools.find((t) => t.id === id)?.name ?? id;
    const docs: Omit<Hit, 'score'>[] = [
      ...data.tools.map((t) => ({
        kind: 'tool' as const,
        id: t.id,
        title: t.name,
        sub: `${CATEGORY_LABELS[t.category]} · ${t.vendor}`,
        body: `${t.tagline} ${t.description} ${t.tags.map((x) => '#' + x).join(' ')} ${t.pricing.note ?? ''}`,
        href: `/tools/${t.id}`,
        category: t.category,
      })),
      ...data.cards.map((c) => ({
        kind: 'card' as const,
        id: c.id,
        title: c.title,
        sub: `${c.toolName} · ${c.type}${c.publishedOn ? ' · ' + c.publishedOn : ''}`,
        body: `${c.what} ${c.whyDevsCare} ${c.tryIt?.code ?? ''} ${c.gotchas.join(' ')} ${c.toolName}`,
        href: `/feed?card=${c.id}`,
        category: c.toolCategory,
      })),
      ...data.free.map((f) => ({
        kind: 'free' as const,
        id: f.id,
        title: `${toolName(f.toolId)}: ${f.kind}`,
        sub: 'free radar',
        body: `${f.offer} catch: ${f.catch} ${f.limits ?? ''}`,
        href: `/free?offer=${f.id}`,
        category: data.tools.find((t) => t.id === f.toolId)?.category,
      })),
      ...data.battles.map((b) => ({
        kind: 'battle' as const,
        id: b.id,
        title: b.title,
        sub: b.tools.map(toolName).join(' vs '),
        body: `${b.job} ${b.verdict} ${b.rows.map((r) => r.label + ' ' + r.values.join(' ')).join(' ')} ${b.tools.map(toolName).join(' ')}`,
        href: `/battles/${b.id}`,
      })),
    ];
    return docs
      .map((d) => {
        const s = score(terms, d.title, `${d.sub} ${d.body} ${d.id}`);
        // Small boost so a tool outranks cards that only mention it.
        return { ...d, score: s && s + (d.kind === 'tool' ? 2 : 0) };
      })
      .filter((d) => d.score > 0)
      .sort((a, b) => b.score - a.score);
  }, [data, terms]);

  const shown = kind === 'all' ? hits : hits.filter((h) => h.kind === kind);
  const count = (k: Kind | 'all') => (k === 'all' ? hits.length : hits.filter((h) => h.kind === k).length);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) {
      e.preventDefault();
      const n = Math.min(shown.length - 1, sel + 1);
      setSel(n);
      itemRefs.current[n]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) {
      e.preventDefault();
      const n = Math.max(0, sel - 1);
      setSel(n);
      itemRefs.current[n]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && shown[sel]) {
      location.href = shown[sel].href;
    } else if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const i = KINDS.findIndex((x) => x.k === kind);
      setKind(KINDS[(i + 1) % KINDS.length].k);
    } else if (e.key === 'Escape') {
      setQ('');
    }
  };

  return (
    <div onKeyDown={onKeyDown}>
      <label className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-lg focus-within:border-accent">
        <span className="dev-only font-mono text-accent">grep -ri</span>
        <span className="simple-only text-lg" aria-hidden="true">🔎</span>
        <span className="sr-only">Search</span>
        <input
          ref={inputRef}
          data-page-search
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Try: free image tools, coding, voice…"
          className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted"
          autoComplete="off"
          spellCheck={false}
        />
        {!data && <span className="font-mono text-xs text-muted">loading…</span>}
      </label>

      <div role="tablist" className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-xs">
        {KINDS.map(({ k, label }) => (
          <button
            key={k}
            role="tab"
            aria-selected={kind === k}
            onClick={() => setKind(k)}
            className={`rounded-md border px-2.5 py-1 ${kind === k ? 'border-accent bg-accent/10 text-text' : 'border-border text-muted hover:text-text'}`}
          >
            {label} {terms.length > 0 && <span className="text-muted">{count(k)}</span>}
          </button>
        ))}
        <span className="ml-auto hidden text-muted sm:block">
          <span className="dev-only"><kbd>↑</kbd>/<kbd>↓</kbd> select · <kbd>Enter</kbd> open · <kbd>Tab</kbd> next type</span>
        </span>
      </div>

      {terms.length === 0 ? (
        <div className="mt-8 font-mono text-sm text-muted">
          <p className="font-sans">Try one of these:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {['free', 'images', 'video', 'voice', 'coding', 'student', 'open source', 'mcp'].map((s) => (
              <button key={s} type="button" onClick={() => setQ(s)} className="rounded-md border border-border px-2.5 py-1 hover:border-accent hover:text-accent">
                {s}
              </button>
            ))}
          </div>
        </div>
      ) : shown.length === 0 && data ? (
        <p className="mt-8 font-mono text-sm text-muted">
          Nothing found for "<span className="text-text">{q}</span>". Try fewer or simpler words, like "images" or "free".
        </p>
      ) : (
        <ul className="mt-4 space-y-1.5" role="listbox" aria-label="Results">
          {shown.slice(0, 80).map((h, i) => (
            <li key={`${h.kind}:${h.id}`} role="option" aria-selected={i === sel}>
              <a
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                href={h.href}
                onMouseEnter={() => setSel(i)}
                className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 transition ${i === sel ? 'border-accent bg-surface' : 'border-transparent hover:bg-surface'}`}
              >
                {h.kind === 'tool' && h.category ? (
                  <ToolMark name={h.title} category={h.category as never} size={30} />
                ) : (
                  <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-lg bg-surface-2 font-mono text-xs text-muted">
                    {h.kind === 'card' ? '✨' : h.kind === 'free' ? '🎁' : '⚖️'}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="truncate font-medium">{highlight(h.title, terms)}</span>
                    <span className="shrink-0 font-mono text-[10px] text-muted uppercase">{KIND_NAME[h.kind]}</span>
                  </span>
                  <span className="block font-mono text-[11px] text-muted">{h.sub}</span>
                  <span className="mt-0.5 block text-sm text-muted">{highlight(excerpt(h.body, terms), terms)}</span>
                </span>
                {i === sel && <kbd className="self-center">↵</kbd>}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
