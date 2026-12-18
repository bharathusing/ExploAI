/**
 * Content schemas — the single source of truth for every JSON file in content/.
 * Used by Astro content collections (build-time) and scripts/validate.ts (CI + local).
 *
 * Keep this file free of path aliases and non-erasable TS syntax:
 * it is executed directly by Node (type stripping) in the validate script.
 */
import { z } from 'zod';

// ─── shared ────────────────────────────────────────────────────

export const CATEGORIES = [
  'coding-agents',
  'llm-apis',
  'open-local-models',
  'agents-mcp',
  'ai-dev-infra',
  'image-video',
  'voice-audio',
  'design-ui-generators',
] as const;

export const CATEGORY_LABELS: Record<(typeof CATEGORIES)[number], string> = {
  'coding-agents': 'Coding agents & AI IDEs',
  'llm-apis': 'LLM APIs',
  'open-local-models': 'Open & local models',
  'agents-mcp': 'Agents & MCP',
  'ai-dev-infra': 'Dev infra for AI',
  'image-video': 'Image & video',
  'voice-audio': 'Voice & audio',
  'design-ui-generators': 'Design & UI generators',
};

export const STACKS = [
  'any',
  'javascript',
  'typescript',
  'react',
  'nextjs',
  'node',
  'python',
  'go',
  'rust',
  'java',
  'mobile',
  'devops',
  'data-ml',
] as const;

export const PLATFORMS = ['web', 'cli', 'vscode', 'jetbrains', 'desktop', 'mobile', 'api', 'self-host'] as const;

export const BADGES = ['free', 'paid', 'beta', 'preview', 'new', 'open-source', 'breaking', 'deprecated'] as const;

export const SNIPPET_LANGS = ['bash', 'powershell', 'js', 'ts', 'tsx', 'python', 'json', 'yaml', 'toml', 'markdown', 'sql', 'text'] as const;

/** draft = written but not yet checked against the official source; verified = a human checked it. */
export const STATUSES = ['draft', 'verified'] as const;

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be kebab-case: lowercase letters, digits and dashes');

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a date like 2026-12-18')
  .refine((d) => !Number.isNaN(Date.parse(d)), 'not a real date');

const httpsUrl = z.url({ protocol: /^https$/, error: 'must be an https:// URL' });

const reviewFields = {
  status: z.enum(STATUSES),
  verifiedOn: isoDate.optional(),
};

function requireVerifiedDate<T extends { status: string; verifiedOn?: string }>(v: T, ctx: z.RefinementCtx) {
  if (v.status === 'verified' && !v.verifiedOn) {
    ctx.addIssue({ code: 'custom', path: ['verifiedOn'], message: 'verified items need a verifiedOn date' });
  }
}

// ─── tools ─────────────────────────────────────────────────────

export const toolSchema = z
  .object({
    id: slug,
    name: z.string().min(1).max(40),
    category: z.enum(CATEGORIES),
    tagline: z.string().min(10).max(90),
    description: z.string().min(30).max(320),
    url: httpsUrl,
    docs: httpsUrl.optional(),
    changelog: httpsUrl.optional(),
    github: httpsUrl.optional(),
    vendor: z.string().min(1).max(40),
    pricing: z.object({
      model: z.enum(['free', 'freemium', 'paid', 'open-source']),
      freeTier: z.boolean(),
      note: z.string().max(160).optional(),
    }),
    openSource: z.boolean(),
    platforms: z.array(z.enum(PLATFORMS)).min(1),
    tags: z.array(slug).max(8).default([]),
    stacks: z.array(z.enum(STACKS)).min(1).default(['any']),
    alternatives: z.array(slug).max(6).default([]),
    updatedAt: isoDate,
    ...reviewFields,
  })
  .strict()
  .superRefine(requireVerifiedDate);

// ─── cards ─────────────────────────────────────────────────────

export const cardSchema = z
  .object({
    id: slug,
    toolId: slug,
    type: z.enum(['feature', 'news', 'free', 'tip']),
    title: z.string().min(8).max(80),
    what: z.string().min(20).max(220),
    whyDevsCare: z.string().min(20).max(220),
    tryIt: z
      .object({
        lang: z.enum(SNIPPET_LANGS),
        code: z.string().min(1).max(800),
        note: z.string().max(160).optional(),
      })
      .strict()
      .optional(),
    badges: z.array(z.enum(BADGES)).max(4).default([]),
    stacks: z.array(z.enum(STACKS)).min(1).default(['any']),
    level: z.enum(['beginner', 'intermediate', 'advanced']),
    source: httpsUrl,
    publishedOn: isoDate.optional(),
    triedIt: z.boolean().default(false),
    gotchas: z.array(z.string().max(140)).max(4).default([]),
    ...reviewFields,
  })
  .strict()
  .superRefine((v, ctx) => {
    requireVerifiedDate(v, ctx);
    if (v.type === 'news' && !v.publishedOn) {
      ctx.addIssue({ code: 'custom', path: ['publishedOn'], message: 'news cards need a publishedOn date' });
    }
  });

// ─── free radar ────────────────────────────────────────────────

export const freeSchema = z
  .object({
    id: slug,
    toolId: slug,
    kind: z.enum(['free-tier', 'credits', 'open-source', 'student', 'trial']),
    offer: z.string().min(10).max(160),
    catch: z.string().min(5).max(200),
    limits: z.string().max(160).optional(),
    needsCard: z.boolean(),
    expires: isoDate.nullable().default(null),
    source: httpsUrl,
    ...reviewFields,
  })
  .strict()
  .superRefine(requireVerifiedDate);

// ─── battles ───────────────────────────────────────────────────

export const battleSchema = z
  .object({
    id: slug,
    title: z.string().min(5).max(80),
    job: z.string().min(10).max(160),
    tools: z.array(slug).min(2).max(4),
    rows: z
      .array(
        z
          .object({
            label: z.string().min(2).max(40),
            values: z.array(z.string().min(1).max(120)),
            winner: slug.optional(),
          })
          .strict(),
      )
      .min(3),
    verdict: z.string().min(20).max(400),
    updatedAt: isoDate,
    ...reviewFields,
  })
  .strict()
  .superRefine((v, ctx) => {
    requireVerifiedDate(v, ctx);
    v.rows.forEach((row, i) => {
      if (row.values.length !== v.tools.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['rows', i, 'values'],
          message: `expected ${v.tools.length} values (one per tool), got ${row.values.length}`,
        });
      }
      if (row.winner && !v.tools.includes(row.winner)) {
        ctx.addIssue({ code: 'custom', path: ['rows', i, 'winner'], message: `winner "${row.winner}" is not in tools` });
      }
    });
  });

export type Tool = z.infer<typeof toolSchema>;
export type Card = z.infer<typeof cardSchema>;
export type FreeOffer = z.infer<typeof freeSchema>;
export type Battle = z.infer<typeof battleSchema>;
