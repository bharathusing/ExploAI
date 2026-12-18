import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, CATEGORY_LABELS } from '@/lib/constants';
import type { FreeOffer, Tool } from '@/lib/schema';
import { copyText, ToolMark } from './ui';

type ToolLite = Pick<Tool, 'id' | 'name' | 'category'>;
type Offer = FreeOffer & { tool: ToolLite };

const KINDS = ['free-tier', 'open-source', 'credits', 'student', 'trial'] as const;
const KIND_LABEL: Record<string, string> = {
  'free-tier': 'free tier',
  'open-source': 'open source',
  credits: 'credits',
  student: 'student',
  trial: 'trial',
};
/** Ring radius by kind: the closer to the center, the more "forever free". */
const RING: Record<string, number> = { 'open-source': 0.34, 'free-tier': 0.6, credits: 0.82, student: 0.82, trial: 0.92 };
const SWEEP_SECONDS = 6;
const SIZE = 560;
const C = SIZE / 2;
const R = C - 24;

function hash(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** Radar of free offers. Sector = galaxy, ring = kind. The sweep pings each blip as it passes. */
export default function FreeRadar({ offers: raw, tools }: { offers: FreeOffer[]; tools: ToolLite[] }) {
  const offers: Offer[] = useMemo(
    () => raw.map((o) => ({ ...o, tool: tools.find((t) => t.id === o.toolId)! })).sort((a, b) => a.tool.name.localeCompare(b.tool.name)),
    [raw, tools],
  );
  const [q, setQ] = useState('');
  const [kinds, setKinds] = useState<string[]>([]);
  const [cat, setCat] = useState<string>('');
  const [noCard, setNoCard] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [reveal, setReveal] = useState<Set<string>>(new Set());
  const listRefs = useRef(new Map<string, HTMLLIElement>());
  const inputRef = useRef<HTMLInputElement>(null);

  // URL ⇄ state
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    setQ(p.get('q') ?? '');
    setKinds(p.get('kind')?.split(',').filter(Boolean) ?? []);
    setCat(p.get('galaxy') ?? '');
    setNoCard(p.has('no-card'));
    setActive(p.get('offer'));
  }, []);
  useEffect(() => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (kinds.length) p.set('kind', kinds.join(','));
    if (cat) p.set('galaxy', cat);
    if (noCard) p.set('no-card', '');
    if (active) p.set('offer', active);
    const qs = p.toString().replace(/=(&|$)/g, '$1');
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }, [q, kinds, cat, noCard, active]);

  const matches = useMemo(() => {
    const k = q.trim().toLowerCase();
    return new Set(
      offers
        .filter(
          (o) =>
            (!kinds.length || kinds.includes(o.kind)) &&
            (!cat || o.tool.category === cat) &&
            (!noCard || !o.needsCard) &&
            (!k || [o.tool.name, o.toolId, o.offer, o.catch, o.kind].join(' ').toLowerCase().includes(k)),
        )
        .map((o) => o.id),
    );
  }, [offers, q, kinds, cat, noCard]);
  const visible = offers.filter((o) => matches.has(o.id));

  // Blip positions: sector by galaxy, ring by kind, jitter by id so they don't overlap.
  const blips = useMemo(() => {
    const sector = (2 * Math.PI) / CATEGORIES.length;
    const perSector = new Map<string, number>();
    return offers.map((o) => {
      const ci = CATEGORIES.indexOf(o.tool.category);
      const n = perSector.get(o.tool.category) ?? 0;
      perSector.set(o.tool.category, n + 1);
      const h = hash(o.id);
      const frac = 0.15 + ((n * 0.37 + (h % 100) / 400) % 0.7);
      const angle = -Math.PI / 2 + ci * sector + frac * sector; // radians, 0 = up
      const r = R * (RING[o.kind] + (((h >> 8) % 100) / 100 - 0.5) * 0.12);
      const deg = ((angle + Math.PI / 2) * 180) / Math.PI;
      return { o, x: C + r * Math.cos(angle), y: C + r * Math.sin(angle), delay: (deg / 360) * SWEEP_SECONDS };
    });
  }, [offers]);

  const focusOffer = (id: string | null, scroll = true) => {
    setActive(id);
    if (id && scroll) listRefs.current.get(id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.body.dataset.overlay) return;
      const inInput = (e.target as HTMLElement).tagName === 'INPUT';
      if (inInput) {
        if (e.key === 'Escape') q ? setQ('') : inputRef.current?.blur();
        return;
      }
      const i = visible.findIndex((o) => o.id === active);
      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        focusOffer(visible[Math.min(visible.length - 1, i + 1)]?.id ?? null);
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        focusOffer(visible[Math.max(0, i - 1)]?.id ?? null);
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (active && (e.target as HTMLElement).tagName !== 'BUTTON' && (e.target as HTMLElement).tagName !== 'A') {
          e.preventDefault();
          toggleReveal(active);
        }
      } else if (e.key === 'n') setNoCard((v) => !v);
      else if (e.key === 'Escape') {
        setActive(null);
        setKinds([]);
        setCat('');
      } else if (/^[1-5]$/.test(e.key)) toggleKind(KINDS[Number(e.key) - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const toggleKind = (k: string) => setKinds((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));
  const toggleReveal = (id: string) =>
    setReveal((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const kindCount = (k: string) => offers.filter((o) => o.kind === k).length;
  const focused = offers.find((o) => o.id === (hover ?? active));

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,560px)_1fr]">
      {/* ── radar ── */}
      <div className="lg:sticky lg:top-20 lg:self-start">
        <div className="relative mx-auto aspect-square w-full max-w-[560px]">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full" role="img" aria-label={`Radar of ${offers.length} free offers. ${matches.size} match the filters.`}>
            <defs>
              <radialGradient id="radar-bg">
                <stop offset="0%" stopColor="var(--green)" stopOpacity="0.10" />
                <stop offset="100%" stopColor="var(--green)" stopOpacity="0.02" />
              </radialGradient>
              <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="var(--green)" stopOpacity="0" />
                <stop offset="100%" stopColor="var(--green)" stopOpacity="0.35" />
              </linearGradient>
            </defs>
            <circle cx={C} cy={C} r={R} fill="url(#radar-bg)" stroke="var(--border)" />
            {[0.34, 0.6, 0.85].map((f) => (
              <circle key={f} cx={C} cy={C} r={R * f} fill="none" stroke="var(--border)" strokeDasharray="3 5" />
            ))}
            {CATEGORIES.map((c, i) => {
              const a = -Math.PI / 2 + (i * 2 * Math.PI) / CATEGORIES.length;
              const mid = a + Math.PI / CATEGORIES.length;
              const on = !cat || cat === c;
              return (
                <g key={c}>
                  <line x1={C} y1={C} x2={C + R * Math.cos(a)} y2={C + R * Math.sin(a)} stroke="var(--border)" />
                  <text
                    x={C + (R + 12) * Math.cos(mid)}
                    y={C + (R + 12) * Math.sin(mid)}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="cursor-pointer font-mono"
                    fontSize="10"
                    fill={on ? `var(--cat-${c})` : 'var(--muted)'}
                    opacity={on ? 1 : 0.4}
                    onClick={() => setCat(cat === c ? '' : c)}
                  >
                    {i + 1}
                  </text>
                </g>
              );
            })}
            {/* ring labels */}
            {(
              [
                [0.34, 'open source'],
                [0.6, 'free tier'],
                [0.85, 'credits · student'],
              ] as const
            ).map(([f, l]) => (
              <text key={l} x={C + 4} y={C - R * f + 12} fontSize="9" className="font-mono" fill="var(--muted)">
                {l}
              </text>
            ))}
            {/* sweep */}
            <g className="radar-sweep" style={{ transformOrigin: `${C}px ${C}px`, animationDuration: `${SWEEP_SECONDS}s` }}>
              <path d={`M ${C} ${C} L ${C} ${C - R} A ${R} ${R} 0 0 1 ${C + R * Math.sin(Math.PI / 5)} ${C - R * Math.cos(Math.PI / 5)} Z`} fill="url(#sweep)" transform={`rotate(-36 ${C} ${C})`} />
              <line x1={C} y1={C} x2={C} y2={C - R} stroke="var(--green)" strokeOpacity="0.8" />
            </g>
            {/* blips */}
            {blips.map(({ o, x, y, delay }) => {
              const on = matches.has(o.id);
              const isActive = o.id === active || o.id === hover;
              return (
                <g
                  key={o.id}
                  transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
                  className="cursor-pointer"
                  onPointerEnter={() => setHover(o.id)}
                  onPointerLeave={() => setHover(null)}
                  onClick={() => focusOffer(o.id)}
                  style={{ opacity: on ? 1 : 0.12, transition: 'opacity .25s' }}
                >
                  <circle r="14" fill="transparent" />
                  {on && <circle r="9" fill={`var(--cat-${o.tool.category})`} className="radar-ping" style={{ animationDelay: `${delay}s`, animationDuration: `${SWEEP_SECONDS}s` }} />}
                  <circle r={isActive ? 6.5 : 4.5} fill={`var(--cat-${o.tool.category})`} stroke={isActive ? 'var(--text)' : 'none'} strokeWidth="2" />
                </g>
              );
            })}
          </svg>

          {focused && (
            <div className="pointer-events-none absolute inset-x-6 bottom-2 rounded-lg border border-border bg-surface/95 px-3 py-2 text-sm shadow-lg backdrop-blur">
              <p className="font-mono text-[11px]" style={{ color: `var(--cat-${focused.tool.category})` }}>
                {focused.tool.name} · {KIND_LABEL[focused.kind]}
              </p>
              <p className="line-clamp-2">{focused.offer}</p>
            </div>
          )}
        </div>
        <p className="mt-3 text-center font-mono text-[11px] text-muted">
          slices = topics (tap a number) · closer to the middle = more free · showing <span className="text-green">{matches.size}</span> of {offers.length}
        </p>
      </div>

      {/* ── controls + list ── */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-w-56 flex-1 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 font-mono text-sm focus-within:border-accent">
            <span className="text-green" aria-hidden="true">🔎</span>
            <span className="sr-only">Filter offers</span>
            <input
              ref={inputRef}
              data-page-search
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search: images, coding, student…"
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
            />
          </label>
          <button
            type="button"
            aria-pressed={noCard}
            onClick={() => setNoCard((v) => !v)}
            className={`rounded-md border px-2.5 py-1.5 font-mono text-xs ${noCard ? 'border-green bg-green/10 text-green' : 'border-border text-muted hover:text-text'}`}
          >
            no card needed <kbd className="ml-1">N</kbd>
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {KINDS.filter((k) => kindCount(k)).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kinds.includes(k)}
              onClick={() => toggleKind(k)}
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${kinds.includes(k) ? 'border-green bg-green/10 text-green' : 'border-border text-muted hover:text-text'}`}
            >
              {KIND_LABEL[k]} {kindCount(k)} <kbd className="ml-0.5">{KINDS.indexOf(k) + 1}</kbd>
            </button>
          ))}
          <select
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            aria-label="Galaxy"
            className="rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-[11px] text-muted"
          >
            <option value="">all galaxies</option>
            {CATEGORIES.map((c, i) => (
              <option key={c} value={c}>
                {i + 1}. {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>

        <ul className="mt-4 space-y-2" aria-label="Free offers">
          {visible.map((o) => {
            const open = reveal.has(o.id);
            const isActive = o.id === active;
            return (
              <li
                key={o.id}
                ref={(el) => {
                  if (el) listRefs.current.set(o.id, el);
                }}
                onPointerEnter={() => setHover(o.id)}
                onPointerLeave={() => setHover(null)}
                className={`rounded-xl border bg-surface p-3 transition ${isActive ? 'border-green ring-1 ring-green/40' : 'border-border'}`}
              >
                <div className="flex items-start gap-3">
                  <ToolMark name={o.tool.name} category={o.tool.category} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 font-mono text-[11px]">
                      <a href={`/tools/${o.toolId}`} className="font-sans text-sm font-semibold hover:text-accent">
                        {o.tool.name}
                      </a>
                      <span className="text-green">{KIND_LABEL[o.kind]}</span>
                      {!o.needsCard && <span className="text-muted">· no card</span>}
                      {o.expires && <span className="text-yellow">· until {o.expires}</span>}
                      {o.status === 'draft' && <span className="text-yellow" title="Not yet double-checked by a person">· unverified</span>}
                    </p>
                    <p className="mt-1 text-sm">{o.offer}</p>
                    {o.limits && <p className="mt-1 font-mono text-[11px] text-muted"># limits: {o.limits}</p>}
                    <button
                      type="button"
                      onClick={() => {
                        setActive(o.id);
                        toggleReveal(o.id);
                      }}
                      aria-expanded={open}
                      className="mt-2 font-mono text-[11px] text-yellow hover:underline"
                    >
                      {open ? '▾' : '▸'} what's the catch? {isActive && <kbd className="ml-1">Space</kbd>}
                    </button>
                    {open && <p className="mt-1 rounded-md border-l-2 border-yellow bg-surface-2/60 px-2 py-1.5 text-xs">{o.catch}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1 font-mono text-[11px] text-muted">
                    <a href={o.source} target="_blank" rel="noopener" className="hover:text-accent">
                      source ↗
                    </a>
                    <button type="button" className="hover:text-accent" onClick={() => copyText(`${location.origin}/free?offer=${o.id}`, 'Link copied')}>
                      share
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
          {!visible.length && (
            <li className="rounded-xl border border-dashed border-border p-6 font-mono text-sm text-muted">
              Nothing matches. <button className="text-accent hover:underline" onClick={() => { setQ(''); setKinds([]); setCat(''); setNoCard(false); }}>clear filters</button>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
