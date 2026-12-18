import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { commonPrefix, complete, execute, type Ctx, type Line, type Seg, type TermData } from '@/lib/terminal/engine';
import { isTheme, setTheme, THEMES } from '@/lib/theme';
import { addTo, getList, removeFrom } from '@/lib/store';
import { copyText } from './ui';

type Mode = 'overlay' | 'page' | 'embed';
type Row = { id: number; line: Line };

const HISTORY_KEY = 'aix:term-history';
let dataPromise: Promise<TermData> | undefined;
const loadData = () => (dataPromise ??= fetch('/api/explore.json').then((r) => r.json()));

const PROMPT: Seg[] = [
  { t: 'explore', c: 'text-accent-2' },
  { t: ':', c: 'text-muted' },
  { t: '~', c: 'text-accent' },
  { t: '$ ', c: 'text-muted' },
];

const BOOT: Line[] = [
  [...PROMPT, { t: 'npx exploai --boot' }],
  [{ t: '✓ ', c: 'text-green' }, { t: 'mapping AI galaxies ' }, { t: '(coding agents, LLM APIs, local models, MCP, …)', c: 'text-muted' }],
  [{ t: '✓ ', c: 'text-green' }, { t: 'loading feature cards, free offers and battles' }],
  [{ t: '✓ ', c: 'text-green' }, { t: 'terminal mode ready ' }, { t: '— this is a real CLI over the whole site.', c: 'text-muted' }],
  [
    { t: 'try: ', c: 'text-muted' },
    { t: 'help', c: 'text-accent', cmd: 'help' },
    { t: '  ·  ', c: 'text-muted' },
    { t: 'ls', c: 'text-accent', cmd: 'ls' },
    { t: '  ·  ', c: 'text-muted' },
    { t: 'news', c: 'text-accent', cmd: 'news' },
    { t: '  ·  ', c: 'text-muted' },
    { t: 'free --no-card', c: 'text-accent', cmd: 'free --no-card' },
    { t: '  ·  ', c: 'text-muted' },
    { t: 'diff cursor zed', c: 'text-accent', cmd: 'diff cursor zed' },
  ],
];

function readHistory(): string[] {
  try {
    const h = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
    return Array.isArray(h) ? h : [];
  } catch {
    return [];
  }
}

export default function Terminal({
  mode = 'page',
  boot = false,
  onClose,
  initialCommand,
}: {
  mode?: Mode;
  boot?: boolean;
  onClose?: () => void;
  /** Run this once on mount (used by "open in terminal" buttons). */
  initialCommand?: string;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [booting, setBooting] = useState(boot);
  const lastList = useRef<string[]>([]);
  const nextId = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const push = useCallback((...lines: Line[]) => {
    setRows((r) => [...r, ...lines.map((line) => ({ id: nextId.current++, line }))].slice(-800));
  }, []);

  useEffect(() => {
    setHistory(readHistory());
    // Warm the data cache only for developers; Simple mode loads it on the first command.
    if (document.documentElement.dataset.mode === 'dev') loadData();
  }, []);

  // Boot animation (home page). Any key or click skips it.
  useEffect(() => {
    if (!boot) {
      push(BOOT[BOOT.length - 1]);
      return;
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = 0;
    let timer = 0;
    const finish = () => {
      window.clearTimeout(timer);
      setRows([]);
      push(...BOOT);
      setBooting(false);
    };
    if (reduced) return finish();
    const step = () => {
      push(BOOT[i++]);
      if (i < BOOT.length) timer = window.setTimeout(step, i === 1 ? 600 : 350);
      else setBooting(false);
    };
    timer = window.setTimeout(step, 250);
    const skip = () => i < BOOT.length && finish();
    window.addEventListener('keydown', skip, { once: true });
    scrollRef.current?.addEventListener('pointerdown', skip, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', skip);
    };
  }, [boot, push]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [rows]);

  useEffect(() => {
    if (mode !== 'embed' && !booting) inputRef.current?.focus();
  }, [mode, booting]);

  const ctxBase = useMemo(
    () => ({
      setLastList: (ids: string[]) => (lastList.current = ids),
      clear: () => setRows([]),
      close: mode === 'overlay' ? onClose : undefined,
      navigate: (url: string) => window.setTimeout(() => (location.href = url), 250),
      setTheme: (id: string) => (isTheme(id) ? (setTheme(id), true) : false),
      themes: THEMES.map((t) => ({ id: t.id, label: t.label })),
      copy: (text: string, label: string) => void copyText(text, label),
      saved: () => getList('saved'),
      save: (id: string, on: boolean) => (on ? addTo('saved', id) : removeFrom('saved', id)),
    }),
    [mode, onClose],
  );

  const run = useCallback(
    async (raw: string) => {
      const cmd = raw.trim();
      push([...PROMPT, { t: raw }]);
      if (!cmd) return;
      const nextHistory = [...readHistory().filter((h) => h !== cmd), cmd].slice(-100);
      setHistory(nextHistory);
      setHistIdx(-1);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(nextHistory));
      } catch {}
      setBusy(true);
      try {
        const data = await loadData();
        const ctx: Ctx = { ...ctxBase, data, history: nextHistory, lastList: lastList.current };
        const out = await execute(cmd, ctx);
        push(...out);
      } catch (e) {
        push([{ t: '✗ ', c: 'text-red' }, { t: `error: ${(e as Error).message}` }]);
      } finally {
        setBusy(false);
      }
    },
    [ctxBase, push],
  );

  const ranInitial = useRef(false);
  useEffect(() => {
    if (!initialCommand || ranInitial.current) return;
    ranInitial.current = true;
    run(initialCommand);
  }, [initialCommand, run]);

  const onKeyDown = async (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const v = input;
      setInput('');
      await run(v);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const data = await loadData();
      const ctx: Ctx = { ...ctxBase, data, history, lastList: lastList.current };
      const { replace, options } = complete(input, ctx);
      if (options.length === 1) {
        const done = options[0];
        setInput(input.slice(0, input.length - replace.length) + done + (done.endsWith('/') || done.endsWith('=') ? '' : ' '));
      } else if (options.length > 1) {
        const prefix = commonPrefix(options);
        if (prefix.length > replace.length) setInput(input.slice(0, input.length - replace.length) + prefix);
        else {
          push([...PROMPT, { t: input }], [{ t: options.slice(0, 60).join('   '), c: 'text-muted' }]);
        }
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!history.length) return;
      const i = histIdx === -1 ? history.length - 1 : Math.max(0, histIdx - 1);
      setHistIdx(i);
      setInput(history[i]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx === -1) return;
      const i = histIdx + 1;
      if (i >= history.length) {
        setHistIdx(-1);
        setInput('');
      } else {
        setHistIdx(i);
        setInput(history[i]);
      }
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      setRows([]);
    } else if (e.ctrlKey && e.key.toLowerCase() === 'c' && !window.getSelection()?.toString()) {
      e.preventDefault();
      push([...PROMPT, { t: input }, { t: '^C', c: 'text-muted' }]);
      setInput('');
    } else if (e.ctrlKey && e.key.toLowerCase() === 'u') {
      e.preventDefault();
      setInput('');
    } else if (e.key === 'Escape' && mode === 'overlay') {
      e.preventDefault();
      onClose?.();
    } else if (e.key === '`' && mode === 'overlay' && !input) {
      e.preventDefault();
      onClose?.();
    }
  };

  const focusInput = () => {
    if (!window.getSelection()?.toString()) inputRef.current?.focus({ preventScroll: true });
  };

  const height = mode === 'page' ? 'h-[calc(100dvh-210px)] min-h-[420px]' : mode === 'overlay' ? 'h-full' : 'h-80 sm:h-96';

  return (
    <div
      className={`flex flex-col overflow-hidden border border-border bg-surface shadow-2xl shadow-black/20 ${mode === 'overlay' ? 'h-full rounded-b-2xl border-t-0' : 'rounded-2xl'}`}
      onClick={focusInput}
    >
      <div className="flex items-center gap-2 border-b border-border bg-surface-2 px-4 py-2.5">
        <span className="h-3 w-3 rounded-full bg-red/80" />
        <span className="h-3 w-3 rounded-full bg-yellow/80" />
        <span className="h-3 w-3 rounded-full bg-green/80" />
        <span className="ml-3 font-mono text-xs text-muted">~/exploai — explo-sh</span>
        <span className="ml-auto font-mono text-[10px] text-muted">
          {booting ? 'press any key to skip' : mode === 'overlay' ? (
            <>
              <kbd>Esc</kbd> or <kbd>`</kbd> to close
            </>
          ) : mode === 'embed' ? (
            <a href="/terminal" className="hover:text-text" onClick={(e) => e.stopPropagation()}>
              full screen ↗
            </a>
          ) : (
            <>
              <kbd>Tab</kbd> complete · <kbd>↑</kbd> history
            </>
          )}
        </span>
      </div>
      <div
        ref={scrollRef}
        role="log"
        aria-live="polite"
        aria-label="Terminal output"
        className={`${height} flex-1 overflow-y-auto px-4 py-3 font-mono text-[13px] leading-relaxed`}
      >
        {rows.map((r) => (
          <div key={r.id} className="min-h-[1.4em] whitespace-pre-wrap break-words">
            {r.line.map((seg, i) => (
              <SegView key={i} seg={seg} onRun={(c) => run(c)} />
            ))}
          </div>
        ))}
        {!booting && (
          <label className="flex items-center">
            {PROMPT.map((p, i) => (
              <span key={i} className={`${p.c} whitespace-pre select-none`}>
                {p.t}
              </span>
            ))}
            <span className="sr-only">Command</span>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setHistIdx(-1);
              }}
              onKeyDown={onKeyDown}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              aria-busy={busy}
              className="min-w-0 flex-1 bg-transparent text-text caret-accent outline-none"
              placeholder={rows.length <= 1 ? 'type help and press Enter' : ''}
            />
          </label>
        )}
        {booting && <span className="cursor-blink inline-block h-4 w-2 translate-y-0.5 bg-accent" />}
      </div>
    </div>
  );
}

function SegView({ seg, onRun }: { seg: Seg; onRun: (cmd: string) => void }) {
  if (seg.cmd) {
    return (
      <button
        type="button"
        className={`${seg.c ?? ''} cursor-pointer whitespace-pre-wrap underline decoration-current/30 underline-offset-2 hover:decoration-current`}
        onClick={(e) => {
          e.stopPropagation();
          onRun(seg.cmd!);
        }}
        title={`run: ${seg.cmd}`}
      >
        {seg.t}
      </button>
    );
  }
  if (seg.href) {
    return (
      <a href={seg.href} target="_blank" rel="noopener" className={seg.c} onClick={(e) => e.stopPropagation()}>
        {seg.t}
      </a>
    );
  }
  return <span className={seg.c}>{seg.t}</span>;
}
