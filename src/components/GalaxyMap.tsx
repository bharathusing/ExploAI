import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { ToolView } from '@/lib/types';
import { CATEGORIES, CATEGORY_HINTS, CATEGORY_LABELS } from '@/lib/constants';
import type { Card } from '@/lib/schema';
import { catVar, ToolMark, Badge } from './ui';

export type MapCard = Pick<Card, 'id' | 'title' | 'type' | 'toolId' | 'publishedOn'> & { isNew: boolean };

type Props = { tools: ToolView[]; cards: MapCard[] };
type VB = { x: number; y: number; w: number; h: number };
type Category = (typeof CATEGORIES)[number];

const W = 1600;
const H = 1000;
const HOME: VB = { x: 0, y: 0, w: W, h: H };
const RINGS = [
  { r: 72, cap: 6, speed: 0.00009 },
  { r: 118, cap: 10, speed: -0.00006 },
];
const MIN_W = 320;
const MAX_W = 2600;

/** Fixed galaxy positions on an ellipse around the center. */
function galaxyCenter(i: number) {
  const a = (i / CATEGORIES.length) * Math.PI * 2 - Math.PI / 2;
  return { x: W / 2 + Math.cos(a) * 560, y: H / 2 + Math.sin(a) * 330 };
}

type Planet = {
  tool: ToolView;
  galaxy: number;
  cx: number;
  cy: number;
  r: number;
  base: number;
  speed: number;
  size: number;
};

function useLayout(tools: ToolView[]) {
  return useMemo(() => {
    const planets: Planet[] = [];
    CATEGORIES.forEach((cat, gi) => {
      const { x, y } = galaxyCenter(gi);
      const list = tools.filter((t) => t.category === cat);
      let idx = 0;
      for (const ring of RINGS) {
        const inRing = list.slice(idx, idx + ring.cap);
        inRing.forEach((tool, k) => {
          planets.push({
            tool,
            galaxy: gi,
            cx: x,
            cy: y,
            r: ring.r,
            base: (k / inRing.length) * Math.PI * 2 + gi * 0.7,
            speed: ring.speed,
            size: 8 + Math.min(tool.cardCount, 6) * 1.3,
          });
        });
        idx += ring.cap;
      }
    });
    return planets;
  }, [tools]);
}

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

export default function GalaxyMap({ tools, cards }: Props) {
  const planets = useLayout(tools);
  const svgRef = useRef<SVGSVGElement>(null);
  const planetEls = useRef(new Map<string, SVGGElement>());
  const positions = useRef(new Map<string, { x: number; y: number }>());
  const clock = useRef(0);
  const hovering = useRef(false);
  const [vb, setVb] = useState<VB>(HOME);
  const vbRef = useRef(vb);
  vbRef.current = vb;
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [motionOn, setMotionOn] = useState(true);
  const tween = useRef<number>(0);

  const selectedTool = tools.find((t) => t.id === selected) ?? null;
  const byId = useMemo(() => new Map(tools.map((t) => [t.id, t])), [tools]);

  const q = query.trim().toLowerCase();
  const matches = useCallback(
    (t: ToolView) =>
      !q || `${t.name} ${t.vendor} ${t.tags.join(' ')} ${t.tagline} ${CATEGORY_LABELS[t.category]}`.toLowerCase().includes(q),
    [q],
  );

  // ── orbit animation (writes transforms directly, no React re-render per frame)
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) setMotionOn(false);
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(now - last, 64);
      last = now;
      if (motionOnRef.current && !hovering.current && !selectedRef.current) clock.current += dt;
      for (const p of planets) {
        const a = p.base + clock.current * p.speed;
        const x = p.cx + Math.cos(a) * p.r;
        const y = p.cy + Math.sin(a) * p.r;
        positions.current.set(p.tool.id, { x, y });
        planetEls.current.get(p.tool.id)?.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [planets]);

  const motionOnRef = useRef(motionOn);
  motionOnRef.current = motionOn;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  // ── camera
  const animateTo = useCallback((target: VB, ms = 520) => {
    cancelAnimationFrame(tween.current);
    const from = vbRef.current;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min((now - start) / ms, 1);
      const k = ease(t);
      setVb({
        x: from.x + (target.x - from.x) * k,
        y: from.y + (target.y - from.y) * k,
        w: from.w + (target.w - from.w) * k,
        h: from.h + (target.h - from.h) * k,
      });
      if (t < 1) tween.current = requestAnimationFrame(step);
    };
    tween.current = requestAnimationFrame(step);
  }, []);

  const focusGalaxy = useCallback(
    (gi: number) => {
      const c = galaxyCenter(gi);
      const w = 560;
      const h = (w * H) / W;
      animateTo({ x: c.x - w / 2, y: c.y - h / 2, w, h });
    },
    [animateTo],
  );

  const zoomBy = useCallback(
    (factor: number, center?: { x: number; y: number }) => {
      const cur = vbRef.current;
      const w = Math.min(MAX_W, Math.max(MIN_W, cur.w * factor));
      const h = (w * H) / W;
      const c = center ?? { x: cur.x + cur.w / 2, y: cur.y + cur.h / 2 };
      const rx = (c.x - cur.x) / cur.w;
      const ry = (c.y - cur.y) / cur.h;
      setVb({ x: c.x - rx * w, y: c.y - ry * h, w, h });
    },
    [],
  );

  const toSvgPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const m = svg.getScreenCTM();
    return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  };

  // wheel zoom (non-passive so we can prevent page scroll)
  useEffect(() => {
    const svg = svgRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelAnimationFrame(tween.current);
      const p = toSvgPoint(e.clientX, e.clientY);
      zoomBy(Math.pow(1.0015, e.deltaY), p);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  // drag to pan
  const drag = useRef<{ x: number; y: number; vb: VB; moved: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as Element).closest('[data-planet]')) return;
    cancelAnimationFrame(tween.current);
    drag.current = { x: e.clientX, y: e.clientY, vb: vbRef.current, moved: false };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const rect = svgRef.current!.getBoundingClientRect();
    const scale = Math.max(d.vb.w / rect.width, d.vb.h / rect.height);
    const dx = (e.clientX - d.x) * scale;
    const dy = (e.clientY - d.y) * scale;
    if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true;
    setVb({ ...d.vb, x: d.vb.x - dx, y: d.vb.y - dy });
  };
  const onPointerUp = () => {
    if (drag.current && !drag.current.moved) setSelected(null);
    drag.current = null;
  };

  const select = useCallback(
    (id: string | null, zoom = false) => {
      setSelected(id);
      const url = new URL(location.href);
      id ? url.searchParams.set('tool', id) : url.searchParams.delete('tool');
      history.replaceState(null, '', url);
      if (id && zoom) {
        const p = planets.find((x) => x.tool.id === id);
        if (p) focusGalaxy(p.galaxy);
      }
    },
    [planets, focusGalaxy],
  );

  // deep links: ?tool=<id> or ?galaxy=<category>
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const tool = p.get('tool');
    const galaxy = p.get('galaxy');
    if (tool && byId.has(tool)) select(tool, true);
    else if (galaxy) {
      const gi = CATEGORIES.indexOf(galaxy as Category);
      if (gi >= 0) focusGalaxy(gi);
    } else if (window.innerWidth < 640) {
      // Phones: the whole universe is too small to read, so start inside the first galaxy.
      focusGalaxy(0);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── keyboard
  const moveSelection = (dx: number, dy: number) => {
    const visible = planets.filter((p) => matches(p.tool));
    if (!visible.length) return;
    const from = selected ? positions.current.get(selected) : { x: vbRef.current.x + vbRef.current.w / 2, y: vbRef.current.y + vbRef.current.h / 2 };
    if (!from) return;
    let best: { id: string; score: number } | null = null;
    for (const p of visible) {
      if (p.tool.id === selected) continue;
      const pos = positions.current.get(p.tool.id);
      if (!pos) continue;
      const vx = pos.x - from.x;
      const vy = pos.y - from.y;
      const along = vx * dx + vy * dy;
      if (selected && along <= 0) continue;
      const across = Math.abs(vx * dy - vy * dx);
      const score = Math.hypot(vx, vy) + across * 1.5;
      if (!best || score < best.score) best = { id: p.tool.id, score };
    }
    if (best) {
      select(best.id);
      const pos = positions.current.get(best.id)!;
      const cur = vbRef.current;
      if (pos.x < cur.x || pos.x > cur.x + cur.w || pos.y < cur.y || pos.y > cur.y + cur.h) {
        animateTo({ ...cur, x: pos.x - cur.w / 2, y: pos.y - cur.h / 2 }, 350);
      }
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey || document.body.dataset.overlay) return;
      const k = e.key;
      const actions: Record<string, () => void> = {
        ArrowLeft: () => moveSelection(-1, 0),
        ArrowRight: () => moveSelection(1, 0),
        ArrowUp: () => moveSelection(0, -1),
        ArrowDown: () => moveSelection(0, 1),
        h: () => moveSelection(-1, 0),
        l: () => moveSelection(1, 0),
        k: () => moveSelection(0, -1),
        j: () => moveSelection(0, 1),
        '+': () => zoomBy(0.8),
        '=': () => zoomBy(0.8),
        '-': () => zoomBy(1.25),
        '0': () => animateTo(HOME),
        Escape: () => (selected ? select(null) : animateTo(HOME)),
        p: () => setMotionOn((m) => !m),
      };
      if (/^[1-8]$/.test(k)) {
        focusGalaxy(Number(k) - 1);
        return;
      }
      if (k === 'Enter' && selected) {
        location.href = `/feed?tool=${selected}`;
        return;
      }
      if (actions[k]) {
        e.preventDefault();
        actions[k]();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const zoomedIn = vb.w < 1000;
  const toolCards = selectedTool ? cards.filter((c) => c.toolId === selectedTool.id) : [];
  const hotCount = tools.filter((t) => t.newCount > 0).length;

  return (
    <div className="relative">
      {/* toolbar */}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-5 pb-3">
        <label className="flex min-w-56 flex-1 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 font-mono text-xs focus-within:border-accent sm:flex-none">
          <span className="text-accent">/</span>
          <span className="sr-only">Filter planets</span>
          <input
            data-page-search
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e: ReactKeyboardEvent<HTMLInputElement>) => {
              if (e.key === 'Escape') {
                setQuery('');
                e.currentTarget.blur();
              }
              if (e.key === 'Enter') {
                const first = planets.find((p) => matches(p.tool));
                if (first) {
                  select(first.tool.id, true);
                  e.currentTarget.blur();
                }
              }
            }}
            placeholder="Find a tool: images, free, coding…"
            className="w-full bg-transparent text-text outline-none placeholder:text-muted"
          />
        </label>
        <div className="flex items-center gap-1 font-mono text-xs">
          <MapBtn onClick={() => zoomBy(0.8)} title="Zoom in (+)">+</MapBtn>
          <MapBtn onClick={() => zoomBy(1.25)} title="Zoom out (−)">−</MapBtn>
          <MapBtn onClick={() => animateTo(HOME)} title="Reset view (0)">⌂</MapBtn>
          <MapBtn onClick={() => setMotionOn((m) => !m)} title="Pause / play orbits (P)" pressed={!motionOn}>
            {motionOn ? '❚❚' : '▶'}
          </MapBtn>
        </div>
        <p className="ml-auto hidden font-mono text-xs text-muted md:block">
          <span className="text-accent">●</span> glowing = news this month · {hotCount} tools
        </p>
      </div>

      <div className="relative mx-auto max-w-[1400px] px-2 sm:px-5">
        <svg
          ref={svgRef}
          viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
          className="block h-[calc(100dvh-340px)] min-h-[380px] sm:h-[calc(100dvh-290px)] sm:min-h-[420px] w-full cursor-grab touch-none rounded-2xl border border-border bg-bg/40 select-none active:cursor-grabbing"
          role="application"
          aria-label="Galaxy map of AI tools. Use arrow keys to move between tools, Enter to open its cards, 1 to 8 to jump to a galaxy, plus and minus to zoom."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerEnter={() => (hovering.current = true)}
          onPointerLeave={() => {
            hovering.current = false;
            drag.current = null;
          }}
        >
          <defs>
            <radialGradient id="core">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.45" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </radialGradient>
            {CATEGORIES.map((c) => (
              <radialGradient key={c} id={`glow-${c}`}>
                <stop offset="0%" stopColor={catVar(c)} stopOpacity="0.55" />
                <stop offset="100%" stopColor={catVar(c)} stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>

          {/* core */}
          <circle cx={W / 2} cy={H / 2} r={120} fill="url(#core)" />
          <text x={W / 2} y={H / 2 - 4} textAnchor="middle" className="fill-text font-mono" fontSize="22" fontWeight="700">
            ExploAI
          </text>
          <text x={W / 2} y={H / 2 + 20} textAnchor="middle" className="fill-muted font-mono" fontSize="12">
            {tools.length} tools · {CATEGORIES.length} galaxies
          </text>

          {/* galaxies */}
          {CATEGORIES.map((cat, gi) => {
            const c = galaxyCenter(gi);
            const count = tools.filter((t) => t.category === cat).length;
            return (
              <g key={cat}>
                <line x1={W / 2} y1={H / 2} x2={c.x} y2={c.y} stroke="var(--border)" strokeDasharray="2 8" />
                {RINGS.map((r) => (
                  <circle key={r.r} cx={c.x} cy={c.y} r={r.r} fill="none" stroke="var(--border)" strokeDasharray="3 6" opacity="0.8" />
                ))}
                <circle cx={c.x} cy={c.y} r={60} fill={`url(#glow-${cat})`} />
                <g
                  role="button"
                  tabIndex={0}
                  aria-label={`${CATEGORY_LABELS[cat]} galaxy, ${count} tools. Press to zoom in.`}
                  className="cursor-pointer outline-none"
                  onClick={() => focusGalaxy(gi)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), focusGalaxy(gi))}
                  data-planet
                >
                  <circle cx={c.x} cy={c.y} r={22} fill={catVar(cat)} opacity="0.9" />
                  <text x={c.x} y={c.y + 4} textAnchor="middle" fontSize="12" className="fill-bg font-mono" fontWeight="700">
                    {gi + 1}
                  </text>
                </g>
                <text
                  x={c.x}
                  y={c.y + (gi === 0 ? -142 : 150)}
                  textAnchor="middle"
                  className="fill-text font-mono"
                  fontSize="14"
                  fontWeight="600"
                >
                  {CATEGORY_LABELS[cat]}
                </text>
              </g>
            );
          })}

          {/* planets */}
          {planets.map((p) => {
            const t = p.tool;
            const a = p.base;
            const x = p.cx + Math.cos(a) * p.r;
            const y = p.cy + Math.sin(a) * p.r;
            const isSel = selected === t.id;
            const isHover = hovered === t.id;
            const dim = !matches(t);
            const showLabel = zoomedIn || isSel || isHover || (!!q && !dim);
            return (
              <g
                key={t.id}
                ref={(el) => {
                  if (el) planetEls.current.set(t.id, el);
                  else planetEls.current.delete(t.id);
                }}
                transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}
                data-planet
                role="button"
                tabIndex={0}
                aria-label={`${t.name}: ${t.tagline}${t.newCount ? `. ${t.newCount} new` : ''}`}
                aria-pressed={isSel}
                className="cursor-pointer outline-none"
                style={{ opacity: dim ? 0.15 : 1, transition: 'opacity .2s' }}
                onClick={() => select(isSel ? null : t.id)}
                onKeyDown={(e) => {
                  if (e.key === ' ') {
                    e.preventDefault();
                    select(isSel ? null : t.id);
                  }
                }}
                onFocus={() => setHovered(t.id)}
                onBlur={() => setHovered(null)}
                onPointerEnter={() => setHovered(t.id)}
                onPointerLeave={() => setHovered(null)}
              >
                {t.newCount > 0 && (
                  <circle r={p.size + 8} fill="none" stroke={catVar(t.category)} strokeWidth="2" className="planet-pulse" />
                )}
                {isSel && <circle r={p.size + 6} fill="none" stroke="var(--text)" strokeWidth="2" strokeDasharray="4 3" />}
                <circle
                  r={p.size}
                  fill={catVar(t.category)}
                  stroke="var(--bg)"
                  strokeWidth="2"
                  style={{ filter: isHover || isSel ? `drop-shadow(0 0 8px ${catVar(t.category)})` : undefined }}
                />
                {t.openSource && <circle r={2.5} cx={p.size * 0.55} cy={-p.size * 0.55} fill="var(--bg)" />}
                {showLabel && (
                  <g pointerEvents="none">
                    <rect
                      x={-(t.name.length * 3.6 + 8)}
                      y={p.size + 5}
                      width={t.name.length * 7.2 + 16}
                      height={18}
                      rx={4}
                      fill="var(--surface)"
                      stroke="var(--border)"
                      opacity="0.95"
                    />
                    <text y={p.size + 18} textAnchor="middle" fontSize="11.5" className="fill-text font-mono">
                      {t.name}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* detail panel */}
        {selectedTool && (
          <ToolPanel
            tool={selectedTool}
            cards={toolCards}
            alternatives={selectedTool.alternatives.map((id) => byId.get(id)).filter(Boolean) as ToolView[]}
            onClose={() => select(null)}
            onSelect={(id) => select(id, true)}
          />
        )}
      </div>

      <ol className="mx-auto mt-3 flex max-w-6xl flex-wrap gap-1.5 px-5 font-mono text-[11px]" aria-label="Galaxies">
        {CATEGORIES.map((c, i) => (
          <li key={c}>
            <button
              onClick={() => focusGalaxy(i)}
              title={CATEGORY_HINTS[c]}
              className="flex items-center gap-2 rounded-lg border border-border bg-surface px-2 py-1 text-muted transition hover:border-accent hover:text-text"
            >
              <kbd>{i + 1}</kbd>
              <span className="h-2 w-2 rounded-full" style={{ background: catVar(c) }} />
              {CATEGORY_LABELS[c]}
            </button>
          </li>
        ))}
      </ol>

      <p className="simple-only mx-auto mt-3 max-w-6xl px-5 text-xs text-muted">
        Drag to move around · scroll or use + − to zoom · tap a planet to learn about it · tap a topic above to fly there
      </p>
      <p className="dev-only mx-auto mt-3 max-w-6xl px-5 font-mono text-[11px] text-muted">
        drag to pan · scroll to zoom · <kbd>←↑↓→</kbd> move between tools · <kbd>Enter</kbd> swipe its cards · <kbd>1–8</kbd> jump to a galaxy ·{' '}
        <kbd>0</kbd> reset · <kbd>P</kbd> pause · <kbd>/</kbd> filter
      </p>
    </div>
  );
}

function MapBtn({ children, onClick, title, pressed }: { children: string; onClick: () => void; title: string; pressed?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={pressed}
      className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-surface text-muted transition hover:border-accent hover:text-text"
    >
      {children}
    </button>
  );
}

function ToolPanel({
  tool,
  cards,
  alternatives,
  onClose,
  onSelect,
}: {
  tool: ToolView;
  cards: MapCard[];
  alternatives: ToolView[];
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const links = [
    { href: tool.url, label: 'website' },
    tool.docs && { href: tool.docs, label: 'docs' },
    tool.changelog && { href: tool.changelog, label: 'changelog' },
    tool.github && { href: tool.github, label: 'github' },
  ].filter(Boolean) as { href: string; label: string }[];

  return (
    <aside
      aria-label={`${tool.name} details`}
      className="absolute inset-x-3 bottom-3 max-h-[70%] overflow-y-auto rounded-2xl border border-border bg-surface/95 shadow-2xl backdrop-blur-md sm:inset-x-auto sm:top-3 sm:right-8 sm:bottom-auto sm:max-h-[calc(100%-1.5rem)] sm:w-[360px]"
    >
      <div className="flex items-start gap-3 border-b border-border p-4">
        <ToolMark name={tool.name} category={tool.category} size={40} />
        <div className="min-w-0">
          <h2 className="text-lg leading-tight font-bold">{tool.name}</h2>
          <p className="font-mono text-[11px] text-muted">
            {tool.vendor} · {CATEGORY_LABELS[tool.category]}
          </p>
        </div>
        <button onClick={onClose} aria-label="Close (Esc)" className="ml-auto rounded px-1.5 font-mono text-muted hover:bg-surface-2 hover:text-text">
          ✕
        </button>
      </div>

      <div className="space-y-4 p-4 text-sm">
        <p className="font-medium">{tool.tagline}</p>
        <p className="text-muted">{tool.description}</p>
        <p className="simple-only rounded-lg bg-surface-2/60 px-3 py-2 text-xs text-muted">
          <span className="font-semibold text-text">{CATEGORY_LABELS[tool.category]}:</span> {CATEGORY_HINTS[tool.category]}
        </p>

        <div className="flex flex-wrap gap-1.5">
          {tool.pricing.freeTier && <Badge kind="free">free tier</Badge>}
          {tool.openSource && <Badge kind="open-source">open source</Badge>}
          {tool.pricing.model !== 'open-source' && <Badge kind={tool.pricing.model}>{tool.pricing.model}</Badge>}
          {tool.status === 'draft' && <Badge kind="beta">unverified</Badge>}
        </div>
        {tool.pricing.note && <p className="font-mono text-xs text-muted"># {tool.pricing.note}</p>}

        <dl className="grid grid-cols-[80px_1fr] gap-y-1.5 font-mono text-xs">
          <dt className="text-muted">platforms</dt>
          <dd>{tool.platforms.join(' · ')}</dd>
          {tool.tags.length > 0 && (
            <>
              <dt className="text-muted">tags</dt>
              <dd>{tool.tags.map((t) => `#${t}`).join(' ')}</dd>
            </>
          )}
        </dl>

        <div className="flex flex-wrap gap-1.5 font-mono text-xs">
          <a href={`/tools/${tool.id}`} className="rounded-md border border-accent/50 px-2 py-1 text-accent hover:bg-accent/10">
            tool page →
          </a>
          {links.map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noopener" className="rounded-md border border-border px-2 py-1 hover:border-accent hover:text-accent">
              ↗ {l.label}
            </a>
          ))}
          <a href={tool.editUrl} target="_blank" rel="noopener" className="rounded-md border border-border px-2 py-1 text-muted hover:text-text">
            ✎ edit
          </a>
        </div>

        {cards.length > 0 && (
          <div>
            <p className="mb-2 font-mono text-xs text-muted">
              {cards.length} update{cards.length > 1 ? 's' : ''}
            </p>
            <ul className="space-y-1">
              {cards.map((c) => (
                <li key={c.id}>
                  <a href={`/feed?card=${c.id}`} className="flex items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-2">
                    <span className="mt-0.5 font-mono text-[10px] text-accent-2 uppercase">{c.type}</span>
                    <span className="flex-1">{c.title}</span>
                    {c.isNew && <span className="font-mono text-[10px] text-accent">NEW</span>}
                  </a>
                </li>
              ))}
            </ul>
            <a
              href={`/feed?tool=${tool.id}`}
              className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-accent px-3 py-2 font-mono text-xs font-semibold text-bg hover:opacity-90"
            >
              See {tool.name} updates <kbd className="border-bg/30 bg-transparent text-bg">Enter</kbd>
            </a>
          </div>
        )}

        {alternatives.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold text-muted">Similar tools</p>
            <div className="flex flex-wrap gap-1.5">
              {alternatives.map((a) => (
                <button
                  key={a.id}
                  onClick={() => onSelect(a.id)}
                  className="flex items-center gap-1.5 rounded-lg border border-border px-2 py-1 text-xs hover:border-accent"
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: catVar(a.category) }} />
                  {a.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
