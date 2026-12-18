/**
 * GET /api/explore.json — all content as one static JSON file, generated at build time.
 * Used by Terminal Mode (fetched lazily on first open) and public as an open data feed.
 */
import type { APIRoute } from 'astro';
import { loadData } from '@/lib/data';

export const GET: APIRoute = async () => {
  const { tools, cards, free, battles } = await loadData();
  const body = {
    generatedAt: new Date().toISOString(),
    tools: tools.map(({ editUrl, ...t }) => t),
    // Drop pre-rendered HTML; the terminal prints snippets as plain text.
    cards: cards.map(({ snippetHtml, editUrl, toolUrl, ...c }) => c),
    free,
    battles,
  };
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
