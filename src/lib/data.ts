/**
 * Build-time data access. Import only from .astro files (runs on the server at build).
 * Joins collections, highlights snippets with Shiki and computes "new" flags.
 */
import { getCollection } from 'astro:content';
import { createHighlighter, createCssVariablesTheme, type Highlighter } from 'shiki';
import { CATEGORY_LABELS, SNIPPET_LANGS } from './schema';
import { editUrl, NAV, NEW_WINDOW_DAYS } from './site';
import type { CardView, PaletteItem, ToolView } from './types';

// Token colors come from CSS variables, so snippets follow the active site theme.
const cssVarsTheme = createCssVariablesTheme({ name: 'css-variables', variablePrefix: '--shiki-' });

let highlighter: Promise<Highlighter> | undefined;
function getHighlighter() {
  highlighter ??= createHighlighter({
    themes: [cssVarsTheme],
    langs: SNIPPET_LANGS.filter((l) => l !== 'text'),
  });
  return highlighter;
}

const BUILD_DATE = new Date();
function isRecent(date?: string) {
  if (!date) return false;
  const days = (BUILD_DATE.getTime() - new Date(date).getTime()) / 86_400_000;
  return days >= 0 && days <= NEW_WINDOW_DAYS;
}

import type { Battle, FreeOffer } from './schema';

let cache: Promise<{ tools: ToolView[]; cards: CardView[]; free: FreeOffer[]; battles: Battle[] }> | undefined;

export function loadData() {
  cache ??= (async () => {
    const [toolEntries, cardEntries, freeEntries, battleEntries, hl] = await Promise.all([
      getCollection('tools'),
      getCollection('cards'),
      getCollection('free'),
      getCollection('battles'),
      getHighlighter(),
    ]);
    const toolsById = new Map(toolEntries.map((e) => [e.data.id, e.data]));

    const cards: CardView[] = cardEntries
      .map((e) => e.data)
      .map((c) => {
        const tool = toolsById.get(c.toolId)!;
        const snippetHtml = c.tryIt
          ? hl.codeToHtml(c.tryIt.code, {
              lang: c.tryIt.lang === 'text' ? 'text' : c.tryIt.lang,
              theme: 'css-variables',
            })
          : undefined;
        return {
          ...c,
          toolName: tool.name,
          toolCategory: tool.category,
          toolUrl: tool.url,
          snippetHtml,
          editUrl: editUrl('cards', c.id),
          isNew: c.type === 'news' && isRecent(c.publishedOn),
        };
      })
      // News first (newest on top), then everything else by id for a stable order.
      .sort((a, b) => {
        const da = a.publishedOn ?? '';
        const db = b.publishedOn ?? '';
        if (da !== db) return db.localeCompare(da);
        return a.id.localeCompare(b.id);
      });

    const free = freeEntries.map((e) => e.data);
    const tools: ToolView[] = toolEntries
      .map((e) => e.data)
      .map((t) => ({
        ...t,
        cardCount: cards.filter((c) => c.toolId === t.id).length,
        freeCount: free.filter((f) => f.toolId === t.id).length,
        newCount: cards.filter((c) => c.toolId === t.id && c.isNew).length,
        editUrl: editUrl('tools', t.id),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const battles = battleEntries.map((e) => e.data).sort((a, b) => a.title.localeCompare(b.title));
    return { tools, cards, free, battles };
  })();
  return cache;
}

/** Everything the ⌘K palette can jump to. Kept small: no card bodies, no snippets. */
export async function loadPaletteItems(): Promise<PaletteItem[]> {
  const { tools, cards, battles } = await loadData();
  const pages: PaletteItem[] = [
    { id: 'page:home', kind: 'page', title: 'Home', href: '/', keywords: 'start terminal' },
    ...NAV.map((n) => ({ id: `page:${n.href}`, kind: 'page' as const, title: n.label, subtitle: n.keys, href: n.href })),
    { id: 'page:/tools', kind: 'page', title: 'All tools', subtitle: 'G O', href: '/tools', keywords: 'index list' },
    { id: 'page:/compare', kind: 'page', title: 'Compare tools', subtitle: 'G D', href: '/compare', keywords: 'diff vs versus' },
    { id: 'page:/search', kind: 'page', title: 'Search everything', subtitle: 'G S', href: '/search', keywords: 'find grep' },
    { id: 'page:/content', kind: 'page', title: 'Content explorer', subtitle: 'G C', href: '/content', keywords: 'stats review' },
    ...battles.map((b) => ({ id: `battle:${b.id}`, kind: 'page' as const, title: `⚔ ${b.title}`, subtitle: 'battle', href: `/battles/${b.id}`, keywords: `vs compare ${b.tools.join(' ')}` })),
  ];
  const actions: PaletteItem[] = [
    { id: 'action:theme', kind: 'action', title: 'Cycle theme', subtitle: 'Alt+T', action: 'theme:cycle', keywords: 'dark light color' },
    { id: 'action:shortcuts', kind: 'action', title: 'Show keyboard shortcuts', subtitle: '?', action: 'shortcuts', keywords: 'help keys' },
    { id: 'action:saved', kind: 'action', title: 'Show saved cards', href: '/feed?view=saved', keywords: 'my stack bookmarks' },
    { id: 'action:reset', kind: 'action', title: 'Reset feed progress', action: 'feed:reset', keywords: 'clear skipped' },
    { id: 'action:terminal', kind: 'action', title: 'Open terminal', subtitle: '`', action: 'terminal', keywords: 'cli console shell command line' },
    { id: 'action:mode-dev', kind: 'action', title: 'Switch to Developer mode', action: 'mode:dev', keywords: 'dev code shortcuts terminal advanced' },
    { id: 'action:mode-simple', kind: 'action', title: 'Switch to Simple mode', action: 'mode:simple', keywords: 'easy plain beginner' },
    { id: 'action:welcome', kind: 'action', title: 'Show the welcome again', action: 'welcome', keywords: 'intro start onboarding' },
  ];
  const toolItems: PaletteItem[] = tools.map((t) => ({
    id: `tool:${t.id}`,
    kind: 'tool',
    title: t.name,
    subtitle: CATEGORY_LABELS[t.category],
    href: `/tools/${t.id}`,
    keywords: `${t.vendor} ${t.tags.join(' ')} ${t.tagline}`,
  }));
  const cardItems: PaletteItem[] = cards.map((c) => ({
    id: `card:${c.id}`,
    kind: 'card',
    title: c.title,
    subtitle: `${c.toolName} · ${c.type}`,
    href: `/feed?card=${c.id}`,
    keywords: `${c.toolName} ${c.badges.join(' ')} ${c.stacks.join(' ')}`,
  }));
  return [...pages, ...actions, ...toolItems, ...cardItems];
}
