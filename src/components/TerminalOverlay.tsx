import { useCallback, useEffect, useState } from 'react';
import Terminal from './Terminal';

/** Quake-style drop-down terminal, toggled with ` from any page. Mounted once in Base. */
export default function TerminalOverlay() {
  const [open, setOpen] = useState(false);
  // Bumped for each external "run this" request so the Terminal remounts and runs it.
  const [request, setRequest] = useState<{ cmd: string; n: number } | null>(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '`' || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable) return;
      if (document.body.dataset.overlay && document.body.dataset.overlay !== 'terminal') return;
      // The ` key is a power-user shortcut; in Simple mode only buttons open the terminal.
      if (document.documentElement.dataset.mode !== 'dev' && !document.body.dataset.overlay) return;
      e.preventDefault();
      setOpen((o) => !o);
    };
    const onToggle = () => setOpen((o) => !o);
    const onRun = (e: Event) => {
      const cmd = (e as CustomEvent<string>).detail;
      setRequest((r) => ({ cmd, n: (r?.n ?? 0) + 1 }));
      setOpen(true);
    };
    window.addEventListener('aix:terminal-run', onRun);
    window.addEventListener('keydown', onKey);
    window.addEventListener('aix:terminal-toggle', onToggle);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('aix:terminal-toggle', onToggle);
      window.removeEventListener('aix:terminal-run', onRun);
    };
  }, []);

  useEffect(() => {
    if (open) document.body.dataset.overlay = 'terminal';
    else if (document.body.dataset.overlay === 'terminal') delete document.body.dataset.overlay;
  }, [open]);

  useEffect(() => {
    if (!open) setRequest(null);
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Terminal">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px]" onMouseDown={close} />
      <div className="absolute inset-x-0 top-0 mx-auto h-[62vh] max-w-5xl animate-[term-down_.18s_ease-out] px-2 sm:px-5">
        <Terminal key={request?.n ?? 0} mode="overlay" onClose={close} initialCommand={request?.cmd} />
      </div>
    </div>
  );
}
