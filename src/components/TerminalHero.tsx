import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { setTheme, isTheme, THEMES } from '@/lib/theme';

/**
 * Interactive terminal teaser on the home page.
 * Plays a short boot sequence (skippable), then accepts commands.
 * This is the seed of the full Terminal Mode planned for v1.
 */

type Line = { id: number; node: ReactNode };

const BOOT: ReactNode[] = [
  <><Prompt /> npx ai-explore --boot</>,
  <><Ok /> mapping AI galaxies <Dim>(coding agents, LLM APIs, local models, MCP, …)</Dim></>,
  <><Ok /> preparing feature cards <Dim>· swipe, save, try</Dim></>,
  <><Ok /> scanning free tiers <Dim>· no credit card required</Dim></>,
  <><span className="text-yellow">!</span> v1 under construction <Dim>— you're early.</Dim></>,
  <><Dim>Type</Dim> <span className="text-accent">help</span> <Dim>to look around. Tab completes, ↑/↓ for history.</Dim></>,
];

const GALAXIES = [
  'coding-agents',
  'llm-apis',
  'open-local-models',
  'agents-and-mcp',
  'ai-dev-infra',
  'image-video',
  'voice-audio',
  'design-ui-generators',
  'free-stuff',
];

const COMMANDS: Record<string, string> = {
  help: 'list commands',
  about: 'what is AI Explore?',
  ls: 'list galaxies (tool categories)',
  roadmap: 'what ships when',
  themes: 'list color themes',
  theme: 'theme <name> — switch theme',
  whoami: 'who are you?',
  clear: 'clear the screen',
};

function Prompt() {
  return (
    <span className="select-none">
      <span className="text-accent-2">explore</span>
      <span className="text-muted">:</span>
      <span className="text-accent">~</span>
      <span className="text-muted">$</span>
    </span>
  );
}
function Ok() {
  return <span className="text-green">✓</span>;
}
function Dim({ children }: { children: ReactNode }) {
  return <span className="text-muted">{children}</span>;
}

export default function TerminalHero() {
  const [lines, setLines] = useState<Line[]>([]);
  const [booting, setBooting] = useState(true);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const idRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const push = useCallback((...nodes: ReactNode[]) => {
    setLines((prev) => [...prev, ...nodes.map((node) => ({ id: idRef.current++, node }))]);
  }, []);

  // Boot sequence — skippable with any key or click.
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      push(...BOOT);
      setBooting(false);
      return;
    }
    let i = 0;
    let timer: number;
    const finish = () => {
      window.clearTimeout(timer);
      setLines([]);
      idRef.current = 0;
      push(...BOOT);
      setBooting(false);
      window.removeEventListener('keydown', finish);
    };
    const step = () => {
      push(BOOT[i]);
      i += 1;
      if (i < BOOT.length) timer = window.setTimeout(step, i === 1 ? 650 : 380);
      else {
        setBooting(false);
        window.removeEventListener('keydown', finish);
      }
    };
    timer = window.setTimeout(step, 250);
    window.addEventListener('keydown', finish, { once: true });
    (window as unknown as { __aixSkipBoot?: () => void }).__aixSkipBoot = finish;
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', finish);
    };
  }, [push]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [lines]);

  const run = (raw: string) => {
    const cmd = raw.trim();
    push(<><Prompt /> {cmd}</>);
    if (!cmd) return;
    setHistory((h) => [...h, cmd]);
    setHistIdx(-1);

    const [name, ...args] = cmd.split(/\s+/);
    switch (name.toLowerCase()) {
      case 'help':
        push(
          ...Object.entries(COMMANDS).map(([k, v]) => (
            <>
              <span className="inline-block w-20 text-accent">{k}</span>
              <Dim>{v}</Dim>
            </>
          )),
        );
        break;
      case 'about':
        push(
          <>AI Explore is a playground for developers to explore AI tools, new features and free offers.</>,
          <Dim>No link dumps. Swipe cards, a galaxy map, a free-tier radar and this terminal.</Dim>,
        );
        break;
      case 'ls':
        push(
          <span className="flex flex-wrap gap-x-5">
            {GALAXIES.map((g) => (
              <span key={g} className="text-accent">
                {g}/
              </span>
            ))}
          </span>,
        );
        break;
      case 'roadmap':
        push(
          <><span className="text-yellow">●</span> v1 <Dim>galaxy map · swipe cards · free radar · ⌘K · terminal mode</Dim></>,
          <><span className="text-muted">○</span> v2 <Dim>auto-updates · "what changed for my stack" · hype meter · digest</Dim></>,
          <><span className="text-muted">○</span> v3 <Dim>sandbox · learning paths · challenges · Ask Explore</Dim></>,
        );
        break;
      case 'themes':
        push(
          ...THEMES.map((t) => (
            <>
              <span className="inline-block w-28 text-accent">{t.id}</span>
              <Dim>{t.label}</Dim>
            </>
          )),
        );
        break;
      case 'theme': {
        const t = args[0];
        if (isTheme(t)) {
          setTheme(t);
          push(<><Ok /> theme set to <span className="text-accent">{t}</span></>);
        } else {
          push(<><span className="text-red">✗</span> usage: theme &lt;{THEMES.map((x) => x.id).join('|')}&gt;</>);
        }
        break;
      }
      case 'whoami':
        push(<>a developer who explores instead of scrolling. <Dim>good choice.</Dim></>);
        break;
      case 'sudo':
        push(<><span className="text-red">✗</span> nice try. this incident will be reported to /dev/null.</>);
        break;
      case 'clear':
        setLines([]);
        break;
      case 'exit':
        push(<Dim>there is no exit. only exploration.</Dim>);
        break;
      default:
        push(<><span className="text-red">✗</span> command not found: {name} <Dim>— try</Dim> <span className="text-accent">help</span></>);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      run(input);
      setInput('');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const parts = input.split(/\s+/);
      const pool = parts.length > 1 && parts[0] === 'theme' ? THEMES.map((t) => t.id) : Object.keys(COMMANDS);
      const last = parts[parts.length - 1];
      const matches = pool.filter((c) => c.startsWith(last));
      if (matches.length === 1) {
        parts[parts.length - 1] = matches[0];
        setInput(parts.join(' ') + (parts.length === 1 ? ' ' : ''));
      } else if (matches.length > 1) {
        push(<><Prompt /> {input}</>, <Dim>{matches.join('   ')}</Dim>);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!history.length) return;
      const idx = histIdx === -1 ? history.length - 1 : Math.max(0, histIdx - 1);
      setHistIdx(idx);
      setInput(history[idx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx === -1) return;
      const idx = histIdx + 1;
      if (idx >= history.length) {
        setHistIdx(-1);
        setInput('');
      } else {
        setHistIdx(idx);
        setInput(history[idx]);
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  };

  return (
    <div
      className="overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl shadow-black/20"
      onClick={() => {
        (window as unknown as { __aixSkipBoot?: () => void }).__aixSkipBoot?.();
        inputRef.current?.focus();
      }}
    >
      <div className="flex items-center gap-2 border-b border-border bg-surface-2 px-4 py-2.5">
        <span className="h-3 w-3 rounded-full bg-red/80" />
        <span className="h-3 w-3 rounded-full bg-yellow/80" />
        <span className="h-3 w-3 rounded-full bg-green/80" />
        <span className="ml-3 font-mono text-xs text-muted">~/ai-explore — zsh</span>
        {booting && <span className="ml-auto font-mono text-[10px] text-muted">press any key to skip</span>}
      </div>
      <div
        ref={scrollRef}
        role="log"
        aria-live="polite"
        className="h-80 overflow-y-auto px-4 py-3 font-mono text-[13px] leading-relaxed sm:h-96"
      >
        {lines.map((l) => (
          <div key={l.id} className="whitespace-pre-wrap break-words">
            {l.node}
          </div>
        ))}
        {!booting && (
          <label className="flex items-center gap-2">
            <Prompt />
            <span className="sr-only">Terminal command</span>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              className="flex-1 bg-transparent text-text caret-accent outline-none"
              placeholder="help"
            />
          </label>
        )}
        {booting && <span className="cursor-blink inline-block h-4 w-2 translate-y-0.5 bg-accent" />}
      </div>
    </div>
  );
}
