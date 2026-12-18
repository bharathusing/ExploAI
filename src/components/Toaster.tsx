import { useEffect, useRef, useState } from 'react';

/** Terminal-style toasts. Trigger with: window.dispatchEvent(new CustomEvent('aix:toast', { detail: 'msg' })) */
export default function Toaster() {
  const [items, setItems] = useState<{ id: number; msg: string }[]>([]);
  const next = useRef(0);

  useEffect(() => {
    const onToast = (e: Event) => {
      const id = next.current++;
      const msg = String((e as CustomEvent).detail ?? '');
      setItems((list) => [...list.slice(-2), { id, msg }]);
      window.setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 1800);
    };
    window.addEventListener('aix:toast', onToast);
    return () => window.removeEventListener('aix:toast', onToast);
  }, []);

  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-10 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
      {items.map((t) => (
        <div
          key={t.id}
          className="animate-[toast-in_.18s_ease-out] rounded-lg border border-border bg-surface-2 px-3.5 py-2 font-mono text-xs text-text shadow-xl"
        >
          {t.msg}
        </div>
      ))}
    </div>
  );
}
