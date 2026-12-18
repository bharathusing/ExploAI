import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { toolSchema, cardSchema, freeSchema, battleSchema } from './lib/schema';

// One JSON file per entry. Entry id = file name (also enforced by `npm run validate`).
const json = (base: string) => glob({ pattern: '*.json', base });

export const collections = {
  tools: defineCollection({ loader: json('./content/tools'), schema: toolSchema }),
  cards: defineCollection({ loader: json('./content/cards'), schema: cardSchema }),
  free: defineCollection({ loader: json('./content/free'), schema: freeSchema }),
  battles: defineCollection({ loader: json('./content/battles'), schema: battleSchema }),
};
