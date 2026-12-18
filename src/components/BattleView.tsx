import { useEffect, useMemo, useState } from 'react';
import type { Battle, Tool } from '@/lib/schema';
import { copyText, toast, ToolMark } from './ui';

type ToolLite = Pick<Tool, 'id' | 'name' | 'category'>;
type Picks = (number | null)[];

const storeKey = (id: string) => `aix:battle:${id}`;
const encode = (p: Picks) => p.map((x) => (x === null ? '-' : String(x))).join('.');
const decode = (s: string, rows: number, cols: number): Picks | null => {
  const parts = s.split('.');
  if (parts.length !== rows) return null;
  return parts.map((x) => (x === '-' ? null : Number(x) >= 0 && Number(x) < cols ? Number(x) : null));
};

/**
 * Split-pane battle. You pick the better tool in each row (click a cell, or J/K + 1–4),
 * a live scoreboard tallies your picks, then you reveal our verdict and see if you agree.
 */
export default function BattleView({ battle, tools }: { battle: Battle; tools: ToolLite[] }) {
  const cols = battle.tools.map((id) => tools.find((t) => t.id === id) ?? { id, name: id, category: 'coding-agents' as const });
  const empty = useMemo<Picks>(() => battle.rows.map(() => null), [battle]);
  const [picks, setPicks] = useState<Picks>(empty);
  const [row, setRow] = useState(0);
  const [revealed, setRevealed] = useState(false);

  // Load from URL (shared link) first, then localStorage.
  useEffect(() => {
    const fromUrl = new URLSearchParams(location.search).get('picks');
    const fromStore = localStorage.getItem(storeKey(battle.id));
    const p = (fromUrl && decode(fromUrl, battle.rows.length, cols.length)) || (fromStore && decode(fromStore, battle.rows.length, cols.length));
    if (p) setPicks(p);
    if (fromUrl) setRevealed(true);
  }, [battle, cols.length]);

  useEffect(() => {
    const any = picks.some((x) => x !== null);
    if (any) localStorage.setItem(storeKey(battle.id), encode(picks));
    else localStorage.removeItem(storeKey(battle.id));
  }, [picks, battle.id]);

  const pick = (r: number, c: number) =>
    setPicks((p) => {
      const n = [...p];
      n[r] = n[r] === c ? null : c;
      return n;
    });

  const score = cols.map((_, c) => picks.filter((x) => x === c).length);
  const picked = picks.filter((x) => x !== null).length;
  const top = Math.max(...score);
  const leaders = top > 0 ? cols.filter((_, c) => score[c] === top) : [];
  const editorWins = battle.rows.filter((r) => r.winner).length;
  const agree = battle.rows.filter((r, i) => r.winner && picks[i] !== null && battle.tools[picks[i]!] === r.winner).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.body.dataset.overlay) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) return;
      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        setRow((r) => Math.min(battle.rows.length - 1, r + 1));
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        setRow((r) => Math.max(0, r - 1));
      } else if (/^[1-4]$/.test(e.key) && Number(e.key) <= cols.length) {
        pick(row, Number(e.key) - 1);
        setRow((r) => Math.min(battle.rows.length - 1, r + 1));
      } else if (e.key === 'v') setRevealed((v) => !v);
      else if (e.key === 'r') {
        setPicks(empty);
        setRevealed(false);
        setRow(0);
        toast('Picks reset');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const share = () => {
    const url = `${location.origin}${location.pathname}?picks=${encode(picks)}`;
    copyText(url, 'Link with your picks copied');
  };

  const grid = { gridTemplateColumns: `minmax(7rem, 11rem) repeat(${cols.length}, minmax(10rem, 1fr))` };

  return (
    <div>
      {/* scoreboard */}
      <div className="sticky top-16 z-10 mb-4 rounded-xl border border-border bg-surface/90 p-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="font-mono text-xs text-muted">
            your picks <span className="text-text">{picked}</span>/{battle.rows.length}
          </p>
          <div className="flex flex-1 flex-wrap gap-3">
            {cols.map((t, c) => (
              <div key={t.id} className="flex min-w-28 flex-1 items-center gap-2">
                <span className={`truncate font-mono text-xs ${leaders.includes(t) ? 'text-green' : 'text-muted'}`}>{t.name}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                  <span className="block h-full rounded-full bg-green transition-all duration-300" style={{ width: `${(score[c] / battle.rows.length) * 100}%` }} />
                </span>
                <span className="font-mono text-xs tabular-nums">{score[c]}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-1.5 font-mono text-xs">
            <button type="button" onClick={() => setRevealed((v) => !v)} className="rounded-md border border-border px-2 py-1 hover:border-accent">
              {revealed ? 'hide' : 'reveal'} our verdict <kbd>V</kbd>
            </button>
            <button type="button" onClick={share} disabled={!picked} className="rounded-md border border-border px-2 py-1 hover:border-accent disabled:opacity-40">
              share picks
            </button>
            <button type="button" onClick={() => { setPicks(empty); setRevealed(false); }} className="rounded-md border border-border px-2 py-1 text-muted hover:text-text">
              reset <kbd>R</kbd>
            </button>
          </div>
        </div>
        {leaders.length > 0 && (
          <p className="mt-2 text-sm">
            <span className="font-mono text-xs text-green">→ your pick: </span>
            <span className="font-semibold">{leaders.map((l) => l.name).join(' = ')}</span>
            {leaders.length > 1 && <span className="text-muted"> (tie, keep picking)</span>}
          </p>
        )}
      </div>

      {/* split pane */}
      <div className="overflow-x-auto rounded-xl border border-border">
        <div className="min-w-fit">
          <div className="grid border-b border-border bg-surface-2/60" style={grid}>
            <div className="px-3 py-3 text-[11px] text-muted">
              <span className="dev-only font-mono"><kbd>J</kbd>/<kbd>K</kbd> row · <kbd>1</kbd>–<kbd>{cols.length}</kbd> pick</span>
              <span className="simple-only">Tap the better one in each row</span>
            </div>
            {cols.map((t, c) => (
              <a key={t.id} href={`/tools/${t.id}`} className="flex items-center gap-2 border-l border-border px-3 py-3 hover:bg-surface">
                <ToolMark name={t.name} category={t.category} size={28} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{t.name}</span>
                  <span className="dev-only font-mono text-[10px] text-muted">key {c + 1}</span>
                </span>
              </a>
            ))}
          </div>

          {battle.rows.map((r, ri) => {
            const isRow = ri === row;
            return (
              <div
                key={r.label}
                className={`grid border-b border-border last:border-b-0 ${isRow ? 'bg-accent/5' : ''}`}
                style={grid}
                onMouseEnter={() => setRow(ri)}
              >
                <div className={`flex items-center gap-2 px-3 py-3 font-mono text-xs ${isRow ? 'text-text' : 'text-muted'}`}>
                  <span className={isRow ? 'text-accent' : 'opacity-0'}>▶</span>
                  {r.label}
                </div>
                {r.values.map((v, ci) => {
                  const mine = picks[ri] === ci;
                  const ours = revealed && r.winner === battle.tools[ci];
                  return (
                    <button
                      key={ci}
                      type="button"
                      aria-pressed={mine}
                      onClick={() => {
                        setRow(ri);
                        pick(ri, ci);
                      }}
                      className={`relative border-l border-border px-3 py-3 text-left text-sm transition ${mine ? 'bg-green/10 text-text shadow-[inset_0_0_0_1px_var(--green)]' : 'hover:bg-surface-2/60'}`}
                    >
                      {v}
                      <span className="mt-1 flex gap-2 font-mono text-[10px]">
                        {mine && <span className="text-green">✓ your pick</span>}
                        {ours && <span className="text-yellow">★ our pick</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {revealed ? (
        <div className="mt-5 rounded-xl border border-green/40 bg-surface p-4">
          <p className="font-mono text-xs text-green"><span className="dev-only">$ cat verdict.md</span><span className="simple-only font-sans font-semibold">Our verdict</span></p>
          <p className="mt-2">{battle.verdict}</p>
          {editorWins > 0 && picked > 0 && (
            <p className="mt-3 font-mono text-xs text-muted">
              you agreed with us on <span className="text-text">{agree}</span> of {editorWins} rows where we picked a winner.
              {agree === editorWins ? ' Great minds think alike!' : agree === 0 ? ' Bold choices!' : ''}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-5 rounded-xl border border-dashed border-border p-4 text-center font-mono text-xs text-muted">
          <span className="simple-only">Tap your favourite in each row, then tap "reveal our verdict" to see if you agree with us.</span>
          <span className="dev-only">pick a winner in each row, then press <kbd>V</kbd> to see if you agree with our verdict</span>
        </p>
      )}
    </div>
  );
}
