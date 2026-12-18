import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_LABELS } from '@/lib/constants';
import type { Tool } from '@/lib/schema';
import { copyText, ToolMark } from './ui';

export type CompareTool = Pick<
  Tool,
  'id' | 'name' | 'category' | 'tagline' | 'vendor' | 'pricing' | 'openSource' | 'platforms' | 'stacks' | 'tags' | 'alternatives'
> & { cardCount: number; offers: string[]; latest?: { id: string; title: string; date?: string } };
type BattleRef = { id: string; title: string; tools: string[] };

const MAX = 4;
type Row = { label: string; get: (t: CompareTool) => string; href?: (t: CompareTool) => string | undefined };
const ROWS: Row[] = [
  { label: 'what it is', get: (t) => t.tagline },
  { label: 'category', get: (t) => CATEGORY_LABELS[t.category] },
  { label: 'made by', get: (t) => t.vendor },
  { label: 'price', get: (t) => t.pricing.model + (t.pricing.note ? ` — ${t.pricing.note}` : '') },
  { label: 'free plan', get: (t) => (t.pricing.freeTier ? 'yes' : 'no') },
  { label: 'open source', get: (t) => (t.openSource ? 'yes' : 'no') },
  { label: 'works on', get: (t) => [...t.platforms].sort().join(', ') },
  { label: 'good for', get: (t) => [...t.stacks].sort().join(', ') },
  { label: 'free options', get: (t) => t.offers.join(' · ') || '—' },
  { label: 'updates', get: (t) => String(t.cardCount) },
  { label: 'latest news', get: (t) => (t.latest ? `${t.latest.date ? t.latest.date + ' · ' : ''}${t.latest.title}` : '—'), href: (t) => (t.latest ? `/feed?card=${t.latest.id}` : undefined) },
];

/** Pick 2–4 tools and diff them like a code review. ?tools=a,b,c */
export default function CompareView({ tools, battles }: { tools: CompareTool[]; battles: BattleRef[] }) {
  const [ids, setIds] = useState<string[]>([]);
  const [hideSame, setHideSame] = useState(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const want = (p.get('tools') ?? '').split(',').filter((id) => tools.some((t) => t.id === id));
    setIds([...new Set(want)].slice(0, MAX));
    setHideSame(p.has('diff-only'));
  }, [tools]);

  useEffect(() => {
    const p = new URLSearchParams();
    if (ids.length) p.set('tools', ids.join(','));
    if (hideSame) p.set('diff-only', '');
    const qs = p.toString().replace(/=(&|$)/g, '$1').replace(/%2C/g, ',');
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }, [ids, hideSame]);

  const chosen = ids.map((id) => tools.find((t) => t.id === id)!).filter(Boolean);
  const battle = chosen.length >= 2 ? battles.find((b) => ids.every((id) => b.tools.includes(id))) : undefined;

  const suggestions = useMemo(() => {
    const k = q.trim().toLowerCase();
    const pool = tools.filter((t) => !ids.includes(t.id));
    if (!k) {
      // Suggest alternatives of what's already chosen first.
      const alts = new Set(chosen.flatMap((t) => t.alternatives));
      return [...pool.filter((t) => alts.has(t.id)), ...pool.filter((t) => !alts.has(t.id))].slice(0, 8);
    }
    return pool.filter((t) => `${t.name} ${t.id} ${t.vendor}`.toLowerCase().includes(k)).slice(0, 8);
  }, [q, tools, ids, chosen]);

  const add = (id: string) => {
    if (ids.length >= MAX) return;
    setIds((x) => [...x, id]);
    setQ('');
    setSel(0);
  };
  const remove = (id: string) => setIds((x) => x.filter((y) => y !== id));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.body.dataset.overlay) return;
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.key === '=' || e.key === 'd') setHideSame((v) => !v);
      else if (e.key === 'a') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const rows = ROWS.map((r) => {
    const vals = chosen.map(r.get);
    return { ...r, vals, same: vals.every((v) => v === vals[0]) };
  });
  const diffCount = rows.filter((r) => !r.same).length;
  const grid = { gridTemplateColumns: `minmax(6rem, 9rem) repeat(${Math.max(chosen.length, 1)}, minmax(11rem, 1fr))` };

  return (
    <div>
      {/* picker */}
      <div className="flex flex-wrap items-center gap-2">
        {chosen.map((t, i) => (
          <span key={t.id} className={`flex items-center gap-2 rounded-lg border px-2 py-1 ${i === 0 ? 'border-red/50' : 'border-green/50'}`}>
            <span className={`dev-only font-mono text-xs ${i === 0 ? 'text-red' : 'text-green'}`}>{i === 0 ? 'a/' : `${'bcd'[i - 1]}/`}</span>
            <ToolMark name={t.name} category={t.category} size={22} />
            <span className="text-sm font-medium">{t.name}</span>
            <button type="button" onClick={() => remove(t.id)} className="font-mono text-xs text-muted hover:text-red" aria-label={`Remove ${t.name}`}>
              ×
            </button>
          </span>
        ))}
        {ids.length < MAX && (
          <div className="relative">
            <label className="flex items-center gap-2 rounded-lg border border-dashed border-border px-2.5 py-1.5 font-mono text-sm focus-within:border-accent">
              <span className="text-accent">+</span>
              <span className="sr-only">Add a tool to compare</span>
              <input
                ref={inputRef}
                data-page-search
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setSel(0);
                }}
                onFocus={() => setOpen(true)}
                onBlur={() => setOpen(false)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSel((s) => Math.min(suggestions.length - 1, s + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSel((s) => Math.max(0, s - 1));
                  } else if (e.key === 'Enter' && suggestions[sel]) {
                    e.preventDefault();
                    add(suggestions[sel].id);
                  } else if (e.key === 'Backspace' && !q && ids.length) {
                    remove(ids[ids.length - 1]);
                  } else if (e.key === 'Escape') {
                    setQ('');
                    inputRef.current?.blur();
                  }
                }}
                placeholder={ids.length ? 'Add another tool…' : 'Type a tool name…'}
                className="w-44 bg-transparent outline-none placeholder:text-muted"
              />
            </label>
            {open && suggestions.length > 0 && (
            <ul className="absolute top-full left-0 z-20 mt-1 w-72 overflow-hidden rounded-lg border border-border bg-surface shadow-xl">
              {suggestions.map((t, i) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      add(t.id);
                    }}
                    className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${i === sel ? 'bg-surface-2' : 'hover:bg-surface-2'}`}
                  >
                    <ToolMark name={t.name} category={t.category} size={22} />
                    <span className="flex-1 truncate">{t.name}</span>
                    <span className="font-mono text-[10px] text-muted">{t.id}</span>
                  </button>
                </li>
              ))}
            </ul>
            )}
          </div>
        )}
        {chosen.length >= 2 && (
          <span className="ml-auto flex gap-1.5 font-mono text-xs">
            <button
              type="button"
              aria-pressed={hideSame}
              onClick={() => setHideSame((v) => !v)}
              className={`rounded-md border px-2 py-1 ${hideSame ? 'border-yellow text-yellow' : 'border-border text-muted hover:text-text'}`}
            >
              only show differences <kbd>D</kbd>
            </button>
            <button type="button" onClick={() => copyText(location.href, 'Compare link copied')} className="rounded-md border border-border px-2 py-1 text-muted hover:text-text">
              copy link
            </button>
          </span>
        )}
      </div>

      {battle && (
        <a href={`/battles/${battle.id}`} className="mt-4 flex items-center gap-2 rounded-xl border border-red/40 bg-red/5 px-4 py-3 text-sm transition hover:border-red">
          <span aria-hidden="true">⚖️</span> We have a full head-to-head for this: <span className="font-semibold">{battle.title}</span>
          <span className="ml-auto text-xs text-muted">pick your winners →</span>
        </a>
      )}

      {chosen.length < 2 ? (
        <div className="mt-6 rounded-xl border border-dashed border-border p-6">
          <p className="dev-only font-mono text-sm text-muted">
            $ diff <span className="text-red">a/{chosen[0]?.id ?? '???'}</span> <span className="text-green">b/???</span>
          </p>
          <p className="mt-2 text-sm text-muted">Add {chosen.length ? 'one more tool' : 'two tools'} to compare them. Or try a popular match-up:</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              ['claude-code', 'codex-cli'],
              ['cursor', 'github-copilot'],
              ['ollama', 'lm-studio'],
              ['gemini-api', 'groq'],
              ['pinecone', 'chroma'],
            ]
              .filter((pair) => pair.every((id) => tools.some((t) => t.id === id)))
              .map((pair) => (
                <button
                  key={pair.join()}
                  type="button"
                  onClick={() => setIds(pair)}
                  className="rounded-md border border-border px-2.5 py-1 font-mono text-xs hover:border-accent hover:text-accent"
                >
                  {pair.map((id) => tools.find((t) => t.id === id)?.name ?? id).join(' vs ')}
                </button>
              ))}
          </div>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border border-border font-mono text-[13px]">
          <div className="min-w-fit">
            <div className="grid border-b border-border bg-surface-2/60 text-xs" style={grid}>
              <div className="px-3 py-2 text-accent-2">
                <span className="dev-only">@@ {diffCount} of {rows.length} differ @@</span>
                <span className="simple-only font-sans">{diffCount} of {rows.length} differ</span>
              </div>
              {chosen.map((t, i) => (
                <a key={t.id} href={`/tools/${t.id}`} className="border-l border-border px-3 py-2 font-sans text-sm font-semibold text-text hover:underline">
                  <span className={`dev-only font-mono text-xs ${i === 0 ? 'text-red' : 'text-green'}`}>{i === 0 ? '--- ' : '+++ '}</span>
                  {t.name}
                </a>
              ))}
            </div>
            {rows
              .filter((r) => !hideSame || !r.same)
              .map((r) => (
                <div key={r.label} className={`grid border-b border-border last:border-b-0 ${r.same ? 'text-muted' : ''}`} style={grid}>
                  <div className="flex gap-2 px-3 py-2 text-xs">
                    <span className={`dev-only ${r.same ? 'text-muted' : 'text-yellow'}`}>{r.same ? '=' : '±'}</span>
                    <span className={`simple-only ${r.same ? 'text-muted' : 'text-yellow'}`} title={r.same ? 'Same' : 'Different'}>{r.same ? '·' : '●'}</span>
                    {r.label}
                  </div>
                  {r.vals.map((v, i) => {
                    const href = r.href?.(chosen[i]);
                    const tint = r.same ? '' : i === 0 ? 'diff-a' : 'diff-b';
                    return (
                      <div key={i} className={`border-l border-border px-3 py-2 font-sans text-sm ${tint}`}>
                        {!r.same && <span className={`dev-only mr-1 font-mono ${i === 0 ? 'text-red' : 'text-green'}`}>{i === 0 ? '-' : '+'}</span>}
                        {href ? (
                          <a href={href} className="hover:text-accent hover:underline">
                            {v}
                          </a>
                        ) : (
                          v
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
