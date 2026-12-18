/**
 * Plain content constants, with no zod import, so browser islands can use them
 * without shipping the schema library. schema.ts re-exports everything here.
 * Executed directly by Node in scripts/validate.ts: keep it erasable TS only.
 */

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
