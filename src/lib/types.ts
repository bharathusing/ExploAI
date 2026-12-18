import type { Card, Tool } from './schema';

/** A card ready for the UI: joined with its tool and with pre-highlighted snippet HTML. */
export type CardView = Card & {
  toolName: string;
  toolCategory: Tool['category'];
  toolUrl: string;
  snippetHtml?: string;
  editUrl: string;
  isNew: boolean;
};

/** A tool ready for the UI, with counts used by the map. */
export type ToolView = Tool & {
  cardCount: number;
  freeCount: number;
  newCount: number;
  editUrl: string;
};

/** One entry in the command palette. */
export type PaletteItem = {
  id: string;
  kind: 'page' | 'tool' | 'card' | 'action';
  title: string;
  subtitle?: string;
  href?: string;
  action?: string;
  keywords?: string;
};
