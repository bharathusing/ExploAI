import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform, type MotionValue, type PanInfo } from 'motion/react';
import type { CardView } from '@/lib/types';
import { CATEGORIES, CATEGORY_LABELS } from '@/lib/constants';
import { addTo, clearList, removeFrom, toggle, useList, type ListKey } from '@/lib/store';
import FeatureCard from './FeatureCard';
import { copyText, toast } from './ui';

type Dir = 'left' | 'right' | 'up';
type TypeFilter = 'all' | CardView['type'];
const TYPES: TypeFilter[] = ['all', 'feature', 'news', 'tip', 'free'];
const ACTION_FOR: Record<Dir, ListKey> = { left: 'skipped', right: 'saved', up: 'tried' };
const SWIPE_DISTANCE = 120;
const SWIPE_VELOCITY = 600;

function isTyping(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null;
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}

export default function SwipeDeck({ cards }: { cards: CardView[] }) {
  const saved = useList('saved');
  const tried = useList('tried');
  const skipped = useList('skipped');

  const [type, setType] = useState<TypeFilter>('all');
  const [category, setCategory] = useState<string>('all');
  const [toolId, setToolId] = useState<string | null>(null);
  const [view, setView] = useState<'deck' | 'saved'>('deck');
  const [pinned, setPinned] = useState<string | null>(null);
  const [history, setHistory] = useState<{ key: ListKey; id: string }[]>([]);
  const exitDir = useRef<Dir>('left');

  // Read deep links once: ?view=saved, ?card=<id>, ?type=, ?category=
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.get('view') === 'saved') setView('saved');
    const card = p.get('card');
    if (card && cards.some((c) => c.id === card)) setPinned(card);
    const t = p.get('type') as TypeFilter | null;
    if (t && TYPES.includes(t)) setType(t);
    const cat = p.get('category');
    if (cat && (CATEGORIES as readonly string[]).includes(cat)) setCategory(cat);
    const tool = p.get('tool');
    if (tool && cards.some((c) => c.toolId === tool)) setToolId(tool);
  }, [cards]);

  // Keep filters in the URL so every state is shareable.
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    type === 'all' ? p.delete('type') : p.set('type', type);
    category === 'all' ? p.delete('category') : p.set('category', category);
    toolId ? p.set('tool', toolId) : p.delete('tool');
    view === 'saved' ? p.set('view', 'saved') : p.delete('view');
    if (!pinned) p.delete('card');
    const qs = p.toString();
    window.history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }, [type, category, toolId, view, pinned]);

  const filtered = useMemo(
    () =>
      cards.filter(
        (c) =>
          (type === 'all' || c.type === type) &&
          (category === 'all' || c.toolCategory === category) &&
          (!toolId || c.toolId === toolId),
      ),
    [cards, type, category, toolId],
  );

  const seen = useMemo(() => new Set([...saved, ...skipped, ...tried]), [saved, skipped, tried]);

  const queue = useMemo(() => {
    const rest = filtered.filter((c) => !seen.has(c.id) && c.id !== pinned);
    const pin = pinned ? cards.find((c) => c.id === pinned) : undefined;
    return pin ? [pin, ...rest] : rest;
  }, [filtered, seen, pinned, cards]);

  const top = queue[0];
  const explored = filtered.filter((c) => seen.has(c.id)).length;

  const act = useCallback(
    (dir: Dir) => {
      if (!top) return;
      exitDir.current = dir;
      const key = ACTION_FOR[dir];
      addTo(key, top.id);
      setHistory((h) => [...h.slice(-49), { key, id: top.id }]);
      if (top.id === pinned) setPinned(null);
      if (dir === 'right') toast('★ Saved');
      if (dir === 'up') toast('✓ Marked as tried');
    },
    [top, pinned],
  );

  const undo = useCallback(() => {
    const last = history[history.length - 1];
    if (!last) return toast('Nothing to undo');
    removeFrom(last.key, last.id);
    setHistory((h) => h.slice(0, -1));
    toast('↶ Undone');
  }, [history]);

  // Keyboard controls.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.altKey || e.metaKey || document.body.dataset.overlay) return;
      if (e.ctrlKey) {
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault();
          undo();
        }
        return;
      }
      if (view === 'saved') {
        if (e.key === 'Escape' || e.key.toLowerCase() === 'b') setView('deck');
        return;
      }
      const k = e.key.toLowerCase();
      const map: Record<string, () => void> = {
        arrowleft: () => act('left'),
        x: () => act('left'),
        j: () => act('left'),
        arrowright: () => act('right'),
        s: () => act('right'),
        arrowup: () => act('up'),
        t: () => act('up'),
        u: undo,
        k: undo,
        backspace: undo,
        c: () => top?.tryIt && copyText(top.tryIt.code, 'Snippet copied'),
        o: () => top && window.open(top.source, '_blank', 'noopener'),
      };
      if (/^[1-5]$/.test(k)) {
        setType(TYPES[Number(k) - 1]);
        return;
      }
      if (map[k]) {
        e.preventDefault();
        map[k]();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, undo, top, view]);

  // Reset from the command palette.
  useEffect(() => {
    const onReset = () => {
      clearList('skipped');
      clearList('tried');
      setHistory([]);
      toast('Feed reset: skipped and tried cards are back');
    };
    window.addEventListener('aix:feed-reset', onReset);
    return () => window.removeEventListener('aix:feed-reset', onReset);
  }, []);

  const savedCards = cards.filter((c) => saved.includes(c.id));

  return (
    <div className="mx-auto max-w-6xl px-5 pb-16">
      {/* toolbar */}
      <div className="flex flex-wrap items-center gap-3 py-5">
        <div role="tablist" aria-label="Card type" className="flex rounded-lg border border-border bg-surface p-0.5 font-mono text-xs">
          {TYPES.map((t, i) => (
            <button
              key={t}
              role="tab"
              aria-selected={type === t}
              onClick={() => setType(t)}
              className={`rounded-md px-2.5 py-1.5 transition ${type === t ? 'bg-surface-2 text-text' : 'text-muted hover:text-text'}`}
              title={`Filter: ${t} (${i + 1})`}
            >
              {t}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 font-mono text-xs text-muted">
          <span className="sr-only">Topic</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-text"
          >
            <option value="all">All topics</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </label>
        {toolId && (
          <button
            onClick={() => setToolId(null)}
            className="rounded-lg border border-accent px-2.5 py-1.5 font-mono text-xs text-accent"
            title="Clear tool filter"
          >
            tool: {cards.find((c) => c.toolId === toolId)?.toolName} ✕
          </button>
        )}
        <div className="ml-auto flex items-center gap-2 font-mono text-xs">
          <button
            onClick={() => setView(view === 'saved' ? 'deck' : 'saved')}
            className={`rounded-lg border px-3 py-1.5 transition ${view === 'saved' ? 'border-green text-green' : 'border-border text-muted hover:text-text'}`}
          >
            ★ saved <span className="tabular-nums">{saved.length}</span>
          </button>
          <span className="hidden text-muted sm:inline">
            ✓ tried <span className="tabular-nums">{tried.length}</span>
          </span>
        </div>
      </div>

      {view === 'saved' ? (
        <section aria-label="Saved cards">
          <div className="mb-4 flex items-center gap-3 font-mono text-sm text-muted">
            <button onClick={() => setView('deck')} className="hover:text-text">
              ← back to deck <kbd>B</kbd>
            </button>
            <span>· {savedCards.length} saved</span>
          </div>
          {savedCards.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-10 text-center text-muted">
              Nothing saved yet. Swipe right or press <kbd>S</kbd> on a card you like.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {savedCards.map((c) => (
                <div key={c.id} className="max-h-[560px]">
                  <FeatureCard
                    card={c}
                    saved
                    tried={tried.includes(c.id)}
                    onSave={() => toggle('saved', c.id)}
                    onTried={() => toggle('tried', c.id)}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_260px]">
          <section aria-label="Card deck" className="mx-auto w-full max-w-xl">
            {/* progress */}
            <div className="mb-3 flex items-center gap-3 font-mono text-xs text-muted">
              <span className="tabular-nums">
                {explored}/{filtered.length} explored
              </span>
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-2">
                <div
                  className="h-full bg-gradient-to-r from-accent to-accent-2 transition-[width] duration-300"
                  style={{ width: `${(explored / Math.max(filtered.length, 1)) * 100}%` }}
                />
              </div>
            </div>

            <div className="relative h-[max(340px,min(560px,calc(100dvh-440px)))] sm:h-[max(400px,min(560px,calc(100dvh-390px)))]">
              {top ? (
                <AnimatePresence custom={exitDir.current} initial={false}>
                  {queue.slice(0, 3).map((card, i) => (
                    <DeckCard
                      key={card.id}
                      card={card}
                      depth={i}
                      onSwipe={act}
                      saved={saved.includes(card.id)}
                      tried={tried.includes(card.id)}
                    />
                  )).reverse()}
                </AnimatePresence>
              ) : (
                <EmptyDeck
                  total={filtered.length}
                  saved={savedCards.length}
                  onSaved={() => setView('saved')}
                  onReset={() => window.dispatchEvent(new CustomEvent('aix:feed-reset'))}
                  filtered={type !== 'all' || category !== 'all' || !!toolId}
                  onClearFilters={() => {
                    setType('all');
                    setCategory('all');
                    setToolId(null);
                  }}
                />
              )}
            </div>

            {/* action buttons (for mouse/touch users and as a visible legend) */}
            <div className="mt-5 flex items-center justify-center gap-3">
              <ActionButton label="Skip" keys="←" onClick={() => act('left')} disabled={!top} tone="red">
                ✕
              </ActionButton>
              <ActionButton label="Undo" keys="U" onClick={undo} disabled={!history.length} tone="muted" small>
                ↶
              </ActionButton>
              <ActionButton label="Tried it" keys="↑" onClick={() => act('up')} disabled={!top} tone="accent-2">
                ✓
              </ActionButton>
              <ActionButton label="Save" keys="→" onClick={() => act('right')} disabled={!top} tone="green">
                ★
              </ActionButton>
            </div>
          </section>

          <aside className="hidden lg:block" aria-label="How to use">
            <div className="simple-only sticky top-24 rounded-xl border border-border bg-surface p-4 text-sm">
              <p className="mb-3 font-semibold">How it works</p>
              <ul className="space-y-2.5 text-muted">
                <li><span className="text-green">★ Save</span>: drag right or tap ★. Find it later under "saved".</li>
                <li><span className="text-red">✕ Skip</span>: drag left or tap ✕.</li>
                <li><span className="text-accent-2">✓ Tried it</span>: drag up if you already used it.</li>
                <li><span className="text-text">↶ Undo</span>: bring back the last card.</li>
              </ul>
              <p className="mt-4 border-t border-border pt-3 text-xs leading-relaxed text-muted">
                Your progress stays in this browser. No account needed.
              </p>
            </div>
            <div className="dev-only sticky top-24 rounded-xl border border-border bg-surface p-4 font-mono text-xs">
              <p className="mb-3 text-muted">// controls</p>
              <ul className="space-y-2">
                {[
                  ['→ / S', 'save'],
                  ['← / X / J', 'skip'],
                  ['↑ / T', 'tried it'],
                  ['U / K', 'undo'],
                  ['C', 'copy snippet'],
                  ['O', 'open source'],
                  ['1–5', 'filter type'],
                  ['Ctrl K', 'search'],
                  ['?', 'all shortcuts'],
                ].map(([k, v]) => (
                  <li key={k} className="flex justify-between gap-2">
                    <kbd>{k}</kbd>
                    <span className="text-muted">{v}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-border pt-3 text-[11px] leading-relaxed text-muted">
                Progress is saved in this browser only. No account needed.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

const exitVariants = {
  exit: (dir: Dir) => ({
    x: dir === 'left' ? -700 : dir === 'right' ? 700 : 0,
    y: dir === 'up' ? -800 : 40,
    rotate: dir === 'left' ? -18 : dir === 'right' ? 18 : 0,
    opacity: 0,
    transition: { duration: 0.32, ease: [0.32, 0.72, 0, 1] as const },
  }),
};

function DeckCard({
  card,
  depth,
  onSwipe,
  saved,
  tried,
}: {
  card: CardView;
  depth: number;
  onSwipe: (d: Dir) => void;
  saved: boolean;
  tried: boolean;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-14, 14]);
  const saveOpacity = useTransform(x, [30, SWIPE_DISTANCE], [0, 1]);
  const skipOpacity = useTransform(x, [-SWIPE_DISTANCE, -30], [1, 0]);
  const triedOpacity = useTransform(y, [-SWIPE_DISTANCE, -30], [1, 0]);
  const isTop = depth === 0;

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const { offset, velocity } = info;
    if (offset.x > SWIPE_DISTANCE || velocity.x > SWIPE_VELOCITY) onSwipe('right');
    else if (offset.x < -SWIPE_DISTANCE || velocity.x < -SWIPE_VELOCITY) onSwipe('left');
    else if (offset.y < -SWIPE_DISTANCE || velocity.y < -SWIPE_VELOCITY) onSwipe('up');
  };

  return (
    <motion.div
      className="absolute inset-0"
      style={{ x, y, rotate, zIndex: 10 - depth, touchAction: isTop ? 'none' : 'auto' }}
      initial={{ scale: 0.94, y: 24, opacity: 0 }}
      animate={{ scale: 1 - depth * 0.04, y: depth * 14, opacity: depth > 1 ? 0.5 : 1 }}
      exit="exit"
      variants={exitVariants}
      transition={{ type: 'spring', stiffness: 320, damping: 30 }}
      drag={isTop}
      dragSnapToOrigin
      dragElastic={0.7}
      onDragEnd={onDragEnd}
      whileDrag={{ cursor: 'grabbing' }}
      aria-hidden={!isTop}
      inert={!isTop}
    >
      <div className={`h-full ${isTop ? 'cursor-grab' : ''}`}>
        <FeatureCard
          card={card}
          saved={saved}
          tried={tried}
          onSave={isTop ? () => onSwipe('right') : undefined}
          onTried={isTop ? () => onSwipe('up') : undefined}
          hints={isTop}
        />
      </div>
      {isTop && (
        <>
          <Stamp opacity={saveOpacity} className="top-8 left-6 -rotate-12 border-green text-green">
            SAVE
          </Stamp>
          <Stamp opacity={skipOpacity} className="top-8 right-6 rotate-12 border-red text-red">
            SKIP
          </Stamp>
          <Stamp opacity={triedOpacity} className="bottom-24 left-1/2 -translate-x-1/2 border-accent-2 text-accent-2">
            TRIED
          </Stamp>
        </>
      )}
    </motion.div>
  );
}

function Stamp({ children, opacity, className }: { children: string; opacity: MotionValue<number>; className: string }) {
  return (
    <motion.span
      aria-hidden="true"
      style={{ opacity }}
      className={`pointer-events-none absolute rounded-lg border-4 bg-surface/80 px-3 py-1 font-mono text-2xl font-black tracking-widest ${className}`}
    >
      {children}
    </motion.span>
  );
}

function ActionButton({
  children,
  label,
  keys,
  onClick,
  disabled,
  tone,
  small,
}: {
  children: string;
  label: string;
  keys: string;
  onClick: () => void;
  disabled?: boolean;
  tone: 'red' | 'green' | 'accent-2' | 'muted';
  small?: boolean;
}) {
  const color = { red: 'text-red hover:border-red', green: 'text-green hover:border-green', 'accent-2': 'text-accent-2 hover:border-accent-2', muted: 'text-muted hover:border-text' }[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`${label} (${keys})`}
      title={`${label} (${keys})`}
      className={`group relative grid place-items-center rounded-full border border-border bg-surface font-bold shadow-lg transition hover:-translate-y-0.5 active:scale-95 disabled:pointer-events-none disabled:opacity-40 ${color} ${small ? 'h-11 w-11 text-base' : 'h-14 w-14 text-xl'}`}
    >
      {children}
      <span className="pointer-events-none absolute -bottom-6 font-mono text-[10px] text-muted opacity-0 transition group-hover:opacity-100">
        {keys}
      </span>
    </button>
  );
}

function EmptyDeck({
  total,
  saved,
  onSaved,
  onReset,
  filtered,
  onClearFilters,
}: {
  total: number;
  saved: number;
  onSaved: () => void;
  onReset: () => void;
  filtered: boolean;
  onClearFilters: () => void;
}) {
  return (
    <div className="grid h-full place-items-center rounded-2xl border border-dashed border-border bg-surface/50 p-8 text-center">
      <div>
        <p className="font-mono text-4xl">🪐</p>
        <h2 className="mt-4 text-xl font-bold">
          {total === 0 ? 'No cards match these filters' : `You explored all ${total} cards here`}
        </h2>
        <p className="mt-2 text-sm text-muted">
          {total === 0 ? 'Try another type or galaxy.' : 'New cards land as the AI world moves. Come back soon.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2 font-mono text-xs">
          {saved > 0 && (
            <button onClick={onSaved} className="rounded-lg border border-green px-3 py-2 text-green">
              ★ review {saved} saved
            </button>
          )}
          {filtered && (
            <button onClick={onClearFilters} className="rounded-lg border border-border px-3 py-2 hover:border-accent">
              clear filters
            </button>
          )}
          <button onClick={onReset} className="rounded-lg border border-border px-3 py-2 hover:border-accent">
            ↺ bring back skipped & tried
          </button>
        </div>
      </div>
    </div>
  );
}
