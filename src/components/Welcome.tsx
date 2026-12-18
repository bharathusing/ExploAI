import { useEffect, useRef, useState } from 'react';
import { setMode, setPersona, type Persona } from '@/lib/mode';
import { toast } from './ui';

const CHOICES: { id: Persona; icon: string; title: string; desc: string; dev: boolean; go: string }[] = [
  { id: 'curious', icon: '🙂', title: "I'm curious about AI", desc: 'Show me what AI tools can do, in plain words.', dev: false, go: '/feed' },
  { id: 'learner', icon: '🎓', title: "I'm a student or learning", desc: 'Find free tools and what to learn next.', dev: false, go: '/free' },
  { id: 'creator', icon: '🎨', title: 'I create things', desc: 'Images, video, voice, design, writing.', dev: false, go: '/map?galaxy=6' },
  { id: 'builder', icon: '🧑‍💻', title: 'I build software', desc: 'Code snippets, shortcuts and a terminal.', dev: true, go: '' },
];

/** First-visit welcome: one question that sets the mode and a good first stop. */
export default function Welcome() {
  const [open, setOpen] = useState(false);
  const firstBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let seen = true;
    try {
      seen = !!localStorage.getItem('aix:welcomed');
    } catch {}
    // Shared links (with a query) go straight to the content; ask on the next visit instead.
    if (!seen && !location.search) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener('aix:welcome-open', reopen);
    return () => window.removeEventListener('aix:welcome-open', reopen);
  }, []);

  useEffect(() => {
    if (!open) return;
    document.body.dataset.overlay = 'welcome';
    firstBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && skip();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (document.body.dataset.overlay === 'welcome') delete document.body.dataset.overlay;
    };
  }, [open]);

  const skip = () => {
    try {
      localStorage.setItem('aix:welcomed', '1');
    } catch {}
    setOpen(false);
  };

  const choose = (c: (typeof CHOICES)[number]) => {
    setPersona(c.id);
    setMode(c.dev ? 'dev' : 'simple');
    setOpen(false);
    toast(c.dev ? '</> Developer mode on. Switch anytime, top right.' : '✓ All set. You can switch modes anytime, top right.');
    const here = location.pathname;
    if (c.go && here === '/') location.href = c.go;
  };

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-3 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="w-full max-w-lg animate-[toast-in_.25s_ease-out] rounded-2xl border border-border bg-surface p-6 shadow-2xl">
        <p className="text-3xl" aria-hidden="true">
          👋
        </p>
        <h2 id="welcome-title" className="mt-2 text-2xl font-bold tracking-tight">
          Welcome to Explo<span className="text-accent">AI</span>
        </h2>
        <p className="mt-1 text-muted">Discover AI tools, what's new and what's free, by swiping and exploring instead of reading long articles.</p>
        <p className="mt-5 text-sm font-semibold">What describes you best?</p>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {CHOICES.map((c, i) => (
            <li key={c.id}>
              <button
                ref={i === 0 ? firstBtn : undefined}
                type="button"
                onClick={() => choose(c)}
                className="flex h-full w-full items-start gap-3 rounded-xl border border-border bg-bg/40 p-3 text-left transition outline-none hover:-translate-y-0.5 hover:border-accent focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/40"
              >
                <span className="text-2xl" aria-hidden="true">
                  {c.icon}
                </span>
                <span>
                  <span className="block font-semibold">{c.title}</span>
                  <span className="mt-0.5 block text-xs text-muted">{c.desc}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-center justify-between text-xs text-muted">
          <span>Saved in this browser only. No account, no email.</span>
          <button type="button" onClick={skip} className="rounded-md px-2 py-1 hover:bg-surface-2 hover:text-text">
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}
