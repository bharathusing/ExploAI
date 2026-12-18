import { useEffect, useState } from 'react';
import { getMode, setMode, type Mode } from '@/lib/mode';
import { toast } from './ui';

/** Two-position switch: Simple ⇄ Developer. Lives in the header. */
export default function ModeSwitch() {
  const [mode, setLocal] = useState<Mode>('simple');

  useEffect(() => {
    setLocal(getMode());
    const on = (e: Event) => setLocal((e as CustomEvent<Mode>).detail);
    window.addEventListener('aix:mode-change', on);
    return () => window.removeEventListener('aix:mode-change', on);
  }, []);

  const flip = () => {
    const next = mode === 'dev' ? 'simple' : 'dev';
    setMode(next);
    toast(next === 'dev' ? '</> Developer mode on: shortcuts, terminal and code' : '✓ Simple mode on');
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={mode === 'dev'}
      onClick={flip}
      title={mode === 'dev' ? 'Developer mode is on. Click for Simple mode.' : 'Simple mode. Click for Developer mode (shortcuts, terminal, code).'}
      className="flex items-center gap-1 rounded-lg border border-border bg-surface p-0.5 text-xs transition hover:border-accent"
    >
      <span className={`rounded-md px-2 py-1 transition ${mode === 'simple' ? 'bg-accent text-bg font-semibold' : 'text-muted'}`}>Simple</span>
      <span className={`rounded-md px-2 py-1 font-mono transition ${mode === 'dev' ? 'bg-accent text-bg font-semibold' : 'text-muted'}`}>
        <span aria-hidden="true">&lt;/&gt;</span>
        <span className="hidden sm:inline"> Dev</span>
        <span className="sr-only sm:hidden"> Developer</span>
      </span>
    </button>
  );
}
