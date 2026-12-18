/** Small shared UI pieces used by several islands. */
import type { ReactNode } from 'react';
import type { Tool } from '@/lib/schema';

export function toast(message: string) {
  window.dispatchEvent(new CustomEvent('aix:toast', { detail: message }));
}

export async function copyText(text: string, label = 'Copied to clipboard') {
  try {
    await navigator.clipboard.writeText(text);
    toast(`✓ ${label}`);
    return true;
  } catch {
    toast('✗ Clipboard blocked by the browser');
    return false;
  }
}

export const catVar = (category: Tool['category']) => `var(--cat-${category})`;

function initials(name: string) {
  const words = name.replace(/[^A-Za-z0-9 .]/g, ' ').split(/[\s.]+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 2).replace(/^./, (c) => c.toUpperCase());
}

/** Monogram "logo" for a tool, tinted by its category. We don't use vendor logos. */
export function ToolMark({ name, category, size = 32 }: { name: string; category: Tool['category']; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-lg font-mono font-bold"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        color: catVar(category),
        background: `color-mix(in oklab, ${catVar(category)} 16%, transparent)`,
        border: `1px solid color-mix(in oklab, ${catVar(category)} 35%, transparent)`,
      }}
    >
      {initials(name)}
    </span>
  );
}

const BADGE_STYLE: Record<string, string> = {
  free: 'text-green border-green/40',
  'open-source': 'text-green border-green/40',
  new: 'text-accent border-accent/40',
  beta: 'text-yellow border-yellow/40',
  preview: 'text-yellow border-yellow/40',
  breaking: 'text-red border-red/40',
  deprecated: 'text-red border-red/40',
  paid: 'text-muted border-border',
};

export function Badge({ children, kind }: { children: ReactNode; kind: string }) {
  return (
    <span
      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-wide uppercase ${BADGE_STYLE[kind] ?? 'text-muted border-border'}`}
    >
      {children}
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd>{children}</kbd>;
}
