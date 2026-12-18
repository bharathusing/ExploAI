export const THEMES = [
  { id: 'dark', label: 'Explore Dark', swatch: ['#0b0d12', '#7c9cff', '#5eead4'] },
  { id: 'light', label: 'Explore Light', swatch: ['#fafafa', '#3b5bdb', '#0d9488'] },
  { id: 'tokyo-night', label: 'Tokyo Night', swatch: ['#1a1b26', '#7aa2f7', '#bb9af7'] },
  { id: 'dracula', label: 'Dracula', swatch: ['#282a36', '#bd93f9', '#ff79c6'] },
  { id: 'catppuccin', label: 'Catppuccin', swatch: ['#1e1e2e', '#89b4fa', '#cba6f7'] },
  { id: 'github', label: 'GitHub', swatch: ['#ffffff', '#0969da', '#8250df'] },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

export const THEME_STORAGE_KEY = 'aix:theme';
export const THEME_EVENT = 'aix:theme-change';

export function isTheme(value: unknown): value is ThemeId {
  return THEMES.some((t) => t.id === value);
}

export function getTheme(): ThemeId {
  const current = document.documentElement.dataset.theme;
  return isTheme(current) ? current : 'dark';
}

export function setTheme(id: ThemeId) {
  document.documentElement.dataset.theme = id;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    /* private mode — theme still applies for this visit */
  }
  window.dispatchEvent(new CustomEvent<ThemeId>(THEME_EVENT, { detail: id }));
}

export function themeLabel(id: ThemeId) {
  return THEMES.find((t) => t.id === id)?.label ?? id;
}
