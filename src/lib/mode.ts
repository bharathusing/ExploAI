/**
 * Simple vs Developer mode. Simple (the default) is plain language for everyone;
 * Developer adds keyboard hints, terminal-style labels, JSON/edit links and the status bar.
 *
 * The mode lives on <html data-mode> (set before first paint in Base.astro), and pages
 * switch text with the .simple-only / .dev-only classes in CSS. That keeps server-rendered
 * HTML identical for everyone, so there are no hydration mismatches.
 */
export type Mode = 'simple' | 'dev';
export type Persona = 'builder' | 'learner' | 'creator' | 'curious';

const KEY = 'aix:mode';

export function getMode(): Mode {
  if (typeof document === 'undefined') return 'simple';
  return document.documentElement.dataset.mode === 'dev' ? 'dev' : 'simple';
}

export function setMode(mode: Mode) {
  document.documentElement.dataset.mode = mode;
  try {
    localStorage.setItem(KEY, mode);
  } catch {}
  window.dispatchEvent(new CustomEvent('aix:mode-change', { detail: mode }));
}

export function setPersona(p: Persona) {
  try {
    localStorage.setItem('aix:persona', p);
    localStorage.setItem('aix:welcomed', '1');
  } catch {}
}
