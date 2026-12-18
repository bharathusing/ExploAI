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

/** Plain-English explanation of each galaxy, for people who don't know the jargon. */
export const CATEGORY_HINTS: Record<(typeof CATEGORIES)[number], string> = {
  'coding-agents': 'AI that writes, explains and fixes code with you.',
  'llm-apis': 'The AI "brains" (like the ones behind ChatGPT or Gemini) that apps plug into.',
  'open-local-models': 'Free AI models you can download and run on your own computer, privately.',
  'agents-mcp': 'Tools for building AI assistants that can take actions, not just chat.',
  'ai-dev-infra': 'Behind-the-scenes building blocks for AI apps, like memory and search.',
  'image-video': 'Create and edit images and videos from a text description.',
  'voice-audio': 'Realistic voices, speech-to-text and AI audio.',
  'design-ui-generators': 'Turn an idea or a sentence into app screens and websites.',
};

/** What each platform tag means, in plain words (used as tooltips). */
export const PLATFORM_HINTS: Record<(typeof PLATFORMS)[number], string> = {
  web: 'Works in your web browser',
  cli: 'Runs in the command line (for developers)',
  vscode: 'Plugin for the VS Code editor',
  jetbrains: 'Plugin for JetBrains editors',
  desktop: 'Desktop app for your computer',
  mobile: 'Phone app',
  api: 'Used from code by developers',
  'self-host': 'You can run it on your own server',
};
