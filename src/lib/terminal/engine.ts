/**
 * Terminal Mode command engine. Pure data in, lines out: no React here.
 * A Line is a list of segments; segments can carry a color class, a command to run on click,
 * or a link. Plain text of a line is used by pipes (| grep, | head, | tail, | wc).
 */
import type { Battle, Card, FreeOffer, Tool } from '../schema';
import { CATEGORIES, CATEGORY_LABELS } from '../constants';

// ─── types ─────────────────────────────────────────────────────

export type Seg = { t: string; c?: string; cmd?: string; href?: string };
export type Line = Seg[];

export type TermTool = Tool & { cardCount: number; freeCount: number; newCount: number };
export type TermCard = Card & { toolName: string; toolCategory: Tool['category']; isNew: boolean };
export type TermData = { tools: TermTool[]; cards: TermCard[]; free: FreeOffer[]; battles: Battle[] };

export type Ctx = {
  data: TermData;
  history: string[];
  /** ids from the last numbered listing, so `card 3` works */
  lastList: string[];
  setLastList: (ids: string[]) => void;
  clear: () => void;
  close?: () => void;
  navigate: (url: string) => void;
  setTheme: (id: string) => boolean;
  themes: { id: string; label: string }[];
  copy: (text: string, label: string) => void;
  saved: () => readonly string[];
  save: (id: string, on: boolean) => void;
};

type Args = { pos: string[]; flags: Record<string, string | true> };
type Cmd = {
  summary: string;
  usage?: string;
  aliases?: string[];
  complete?: (ctx: Ctx, argIndex: number) => string[];
  run: (a: Args, ctx: Ctx) => Line[] | Promise<Line[]>;
};

// ─── line helpers ──────────────────────────────────────────────

const L = (...segs: (Seg | string)[]): Line => segs.map((s) => (typeof s === 'string' ? { t: s } : s));
const s = (t: string, c?: string): Seg => ({ t, c });
const cmdSeg = (t: string, cmd: string, c = 'text-accent'): Seg => ({ t, cmd, c });
/** A clickable cell padded to a column width; only the text is clickable/underlined. */
const cmdPad = (t: string, n: number, cmd: string, c = 'text-accent'): Seg[] => {
  const cell = pad(t, n);
  const text = cell.trimEnd();
  return [{ t: text, cmd, c }, { t: cell.slice(text.length) }];
};
const link = (t: string, href: string): Seg => ({ t, href, c: 'text-accent underline decoration-dotted' });
const blank = (): Line => [{ t: '' }];
const err = (msg: string): Line[] => [L(s('✗ ', 'text-red'), msg)];
const ok = (msg: string): Line[] => [L(s('✓ ', 'text-green'), msg)];
const dim = (t: string) => s(t, 'text-muted');
const pad = (t: string, n: number) => (t.length >= n ? t.slice(0, Math.max(n - 1, 1)) + (t.length > n ? '…' : '') : t + ' '.repeat(n - t.length));
export const lineText = (l: Line) => l.map((x) => x.t).join('');

const CAT_COLOR: Record<string, string> = {
  'coding-agents': 'text-[color:var(--cat-coding-agents)]',
  'llm-apis': 'text-[color:var(--cat-llm-apis)]',
  'open-local-models': 'text-[color:var(--cat-open-local-models)]',
  'agents-mcp': 'text-[color:var(--cat-agents-mcp)]',
  'ai-dev-infra': 'text-[color:var(--cat-ai-dev-infra)]',
  'image-video': 'text-[color:var(--cat-image-video)]',
  'voice-audio': 'text-[color:var(--cat-voice-audio)]',
  'design-ui-generators': 'text-[color:var(--cat-design-ui-generators)]',
};
const dot = (cat: string) => s('● ', CAT_COLOR[cat]);

// ─── lookup helpers ────────────────────────────────────────────

function findTool(ctx: Ctx, q?: string): TermTool | undefined {
  if (!q) return;
  const k = q.toLowerCase();
  const { tools } = ctx.data;
  return (
    tools.find((t) => t.id === k) ??
    tools.find((t) => t.name.toLowerCase() === k) ??
    tools.find((t) => t.id.startsWith(k)) ??
    tools.find((t) => t.name.toLowerCase().includes(k))
  );
}

function findCard(ctx: Ctx, q?: string): TermCard | undefined {
  if (!q) return;
  const n = Number(q.replace(/^#/, ''));
  if (Number.isInteger(n) && n >= 1 && n <= ctx.lastList.length) {
    return ctx.data.cards.find((c) => c.id === ctx.lastList[n - 1]);
  }
  return ctx.data.cards.find((c) => c.id === q) ?? ctx.data.cards.find((c) => c.id.includes(q));
}

function findGalaxy(q?: string) {
  if (!q) return;
  const k = q.replace(/\/$/, '').toLowerCase();
  const n = Number(k);
  if (Number.isInteger(n) && n >= 1 && n <= CATEGORIES.length) return CATEGORIES[n - 1];
  return CATEGORIES.find((c) => c === k || c.startsWith(k));
}

function notFoundTool(q?: string): Line[] {
  return q ? err(`no tool matches "${q}" — try: tools | grep ${q}`) : err('which tool? e.g. open claude-code');
}

function cardList(ctx: Ctx, cards: TermCard[]): Line[] {
  ctx.setLastList(cards.map((c) => c.id));
  if (!cards.length) return [L(dim('(no cards)'))];
  return cards.map((c, i) =>
    L(
      s(pad(`#${i + 1}`, 5), 'text-muted'),
      s(pad(c.type, 8), 'text-accent-2'),
      s(pad(c.publishedOn ?? '', 12), 'text-muted'),
      cmdSeg(c.title, `card ${c.id}`, 'text-text hover:text-accent'),
      ...(c.isNew ? [s('  NEW', 'text-accent')] : []),
      ...(c.badges.includes('breaking') ? [s('  BREAKING', 'text-red')] : []),
    ),
  );
}

// ─── arg parsing ───────────────────────────────────────────────

export function tokenize(input: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(input))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

function parseArgs(tokens: string[]): Args {
  const pos: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.startsWith('--')) {
      const [k, v] = t.slice(2).split('=');
      flags[k] = v ?? true;
    } else if (/^-[a-z]$/i.test(t) && tokens[i + 1] && /^\d+$/.test(tokens[i + 1])) {
      flags[t.slice(1)] = tokens[++i];
    } else if (/^-[a-z]+$/i.test(t)) {
      for (const ch of t.slice(1)) flags[ch] = true;
    } else pos.push(t);
  }
  return { pos, flags };
}

// ─── commands ──────────────────────────────────────────────────

const toolIds = (ctx: Ctx) => ctx.data.tools.map((t) => t.id);
const PAGES: Record<string, string> = { home: '/', '~': '/', '..': '/', map: '/map', feed: '/feed', free: '/free', battles: '/battles', compare: '/compare', search: '/search', tools: '/tools', content: '/content', terminal: '/terminal' };

export const COMMANDS: Record<string, Cmd> = {
  help: {
    summary: 'list commands, or help <command>',
    aliases: ['man'],
    complete: () => Object.keys(COMMANDS),
    run: ({ pos }) => {
      if (pos[0]) {
        const c = resolve(pos[0]);
        if (!c) return err(`no manual entry for ${pos[0]}`);
        return [
          L(s(c.name, 'text-accent font-bold'), dim(' — '), c.cmd.summary),
          ...(c.cmd.usage ? [L(dim('usage: '), c.cmd.usage)] : []),
          ...(c.cmd.aliases?.length ? [L(dim('aliases: '), c.cmd.aliases.join(', '))] : []),
        ];
      }
      const groups: [string, string[]][] = [
        ['explore', ['ls', 'tools', 'open', 'cards', 'card', 'news', 'search']],
        ['compare', ['free', 'battles', 'battle', 'diff']],
        ['you', ['save', 'saved', 'copy']],
        ['navigate', ['cd', 'map', 'pwd']],
        ['shell', ['theme', 'history', 'clear', 'neofetch', 'whoami', 'echo', 'date', 'exit']],
      ];
      const lines: Line[] = [];
      for (const [g, names] of groups) {
        lines.push(L(dim(`// ${g}`)));
        for (const n of names) lines.push(L(s('  '), ...cmdPad(n, 10, `help ${n}`), dim(COMMANDS[n].summary)));
      }
      lines.push(blank());
      lines.push(L(dim('pipes: '), s('tools --free | grep mcp | head 5', 'text-text'), dim('   ·   click any '), s('highlighted', 'text-accent'), dim(' text to run it')));
      lines.push(L(dim('keys:  '), s('Tab', 'text-text'), dim(' complete · '), s('↑↓', 'text-text'), dim(' history · '), s('Ctrl+L', 'text-text'), dim(' clear · '), s('Ctrl+C', 'text-text'), dim(' cancel')));
      return lines;
    },
  },

  ls: {
    summary: 'list galaxies, or the tools in one',
    usage: 'ls [galaxy|1-8]',
    aliases: ['dir'],
    complete: () => [...CATEGORIES.map((c) => `${c}/`)],
    run: ({ pos, flags }, ctx) => {
      const g = findGalaxy(pos[0]);
      if (pos[0] && !g) return err(`ls: ${pos[0]}: no such galaxy — run ls`);
      if (!g) {
        return CATEGORIES.map((c, i) => {
          const n = ctx.data.tools.filter((t) => t.category === c).length;
          return L(dim(`${i + 1}  `), s('drwxr-xr-x  ', 'text-muted'), s(pad(String(n), 4), 'text-yellow'), dot(c), cmdSeg(`${c}/`, `ls ${c}`), dim(`   ${CATEGORY_LABELS[c]}`));
        });
      }
      const list = ctx.data.tools.filter((t) => t.category === g);
      return [
        L(dot(g), s(CATEGORY_LABELS[g], 'font-bold'), dim(`  (${list.length} tools)`)),
        ...list.map((t) =>
          L(
            s('  '),
            ...cmdPad(t.id, 22, `open ${t.id}`),
            s(pad(t.pricing.freeTier ? 'free' : '', 6), 'text-green'),
            s(pad(t.openSource ? 'oss' : '', 5), 'text-green'),
            s(pad(`${t.cardCount}c`, 5), 'text-muted'),
            flags.l ? dim(t.tagline) : dim(''),
          ),
        ),
      ];
    },
  },

  tools: {
    summary: 'list all tools (filters: --free --oss --cat=<galaxy> --tag=<tag>)',
    usage: 'tools [--free] [--oss] [--cat=llm-apis] [--tag=mcp]',
    complete: () => ['--free', '--oss', ...CATEGORIES.map((c) => `--cat=${c}`)],
    run: ({ flags }, ctx) => {
      let list = ctx.data.tools;
      if (flags.free) list = list.filter((t) => t.pricing.freeTier);
      if (flags.oss) list = list.filter((t) => t.openSource);
      if (typeof flags.cat === 'string') {
        const g = findGalaxy(flags.cat);
        list = list.filter((t) => t.category === g);
      }
      if (typeof flags.tag === 'string') list = list.filter((t) => t.tags.includes(flags.tag as string));
      return [
        L(s(pad('ID', 22) + pad('NAME', 22) + pad('GALAXY', 22) + pad('FREE', 6) + pad('OSS', 5) + 'CARDS', 'text-muted')),
        ...list.map((t) =>
          L(
            ...cmdPad(t.id, 22, `open ${t.id}`),
            s(pad(t.name, 22)),
            s(pad(t.category, 22), CAT_COLOR[t.category]),
            s(pad(t.pricing.freeTier ? 'yes' : '-', 6), t.pricing.freeTier ? 'text-green' : 'text-muted'),
            s(pad(t.openSource ? 'yes' : '-', 5), t.openSource ? 'text-green' : 'text-muted'),
            s(String(t.cardCount), 'text-muted'),
          ),
        ),
        L(dim(`${list.length} tool(s)`)),
      ];
    },
  },

  open: {
    summary: 'show everything about a tool',
    usage: 'open <tool>',
    aliases: ['show', 'cat', 'info'],
    complete: toolIds,
    run: ({ pos }, ctx) => {
      const t = findTool(ctx, pos.join(' '));
      if (!t) return notFoundTool(pos[0]);
      const cards = ctx.data.cards.filter((c) => c.toolId === t.id);
      const free = ctx.data.free.filter((f) => f.toolId === t.id);
      const kv = (k: string, ...v: (Seg | string)[]) => L(s(pad(k, 12), 'text-muted'), ...v);
      const links = [
        ['web', t.url],
        ['docs', t.docs],
        ['changelog', t.changelog],
        ['github', t.github],
      ].filter(([, h]) => h) as [string, string][];
      const lines: Line[] = [
        L(dot(t.category), s(t.name, 'font-bold text-text'), dim(`  (${t.id})`), ...(t.status === 'draft' ? [s('  draft', 'text-yellow')] : [])),
        L(s(t.tagline, 'text-text')),
        L(dim(t.description)),
        blank(),
        kv('vendor', t.vendor),
        kv('galaxy', cmdSeg(CATEGORY_LABELS[t.category], `ls ${t.category}`)),
        kv('pricing', s(t.pricing.model, t.pricing.freeTier ? 'text-green' : 'text-text'), ...(t.pricing.note ? [dim(` — ${t.pricing.note}`)] : [])),
        kv('open source', s(t.openSource ? 'yes' : 'no', t.openSource ? 'text-green' : 'text-muted')),
        kv('platforms', t.platforms.join(', ')),
        ...(t.tags.length ? [kv('tags', t.tags.map((x) => `#${x}`).join(' '))] : []),
        kv('links', ...links.flatMap(([k, h], i) => [...(i ? [dim('  ')] : []), link(k, h)])),
      ];
      if (t.alternatives.length) lines.push(kv('vs', ...t.alternatives.flatMap((a, i) => [...(i ? [dim(', ')] : []), cmdSeg(a, `diff ${t.id} ${a}`)])));
      if (free.length) {
        lines.push(blank(), L(dim(`// free (${free.length})`)));
        for (const f of free) lines.push(L(s('  $ ', 'text-green'), f.offer), L(dim(`    catch: ${f.catch}`)));
      }
      if (cards.length) {
        lines.push(blank(), L(dim(`// cards (${cards.length}) — click or: card <#>`)));
        lines.push(...cardList(ctx, cards));
      }
      lines.push(blank(), L(dim('→ '), cmdSeg('tool page', `cd tools/${t.id}`), dim('  ·  '), cmdSeg('map ' + t.id, `map ${t.id}`), dim('  ·  '), cmdSeg('swipe its cards', `cd feed?tool=${t.id}`)));
      return lines;
    },
  },

  cards: {
    summary: 'list cards (filters: tool, --type=news|tip|feature|free, --new)',
    usage: 'cards [tool] [--type=news] [--new]',
    complete: toolIds,
    run: ({ pos, flags }, ctx) => {
      let list = ctx.data.cards;
      if (pos[0]) {
        const t = findTool(ctx, pos[0]);
        if (!t) return notFoundTool(pos[0]);
        list = list.filter((c) => c.toolId === t.id);
      }
      if (typeof flags.type === 'string') list = list.filter((c) => c.type === flags.type);
      if (flags.new) list = list.filter((c) => c.isNew);
      return [...cardList(ctx, list), L(dim(`${list.length} card(s) · open one with `), s('card <#>', 'text-text'))];
    },
  },

  card: {
    summary: 'read one card, with its snippet',
    usage: 'card <#|id>',
    complete: (ctx) => ctx.data.cards.map((c) => c.id),
    run: ({ pos }, ctx) => {
      const c = findCard(ctx, pos[0]);
      if (!c) return err(pos[0] ? `no card "${pos[0]}" — list some with: cards` : 'which card? e.g. card 1 (after cards)');
      const saved = ctx.saved().includes(c.id);
      const lines: Line[] = [
        L(dot(c.toolCategory), cmdSeg(c.toolName, `open ${c.toolId}`), dim(` · ${c.type}${c.publishedOn ? ` · ${c.publishedOn}` : ''} · ${c.level}`), ...c.badges.map((b) => s(`  [${b}]`, b === 'breaking' || b === 'deprecated' ? 'text-red' : b === 'free' || b === 'open-source' ? 'text-green' : 'text-yellow'))),
        L(s(c.title, 'font-bold text-text')),
        L(s(c.what)),
        L(s('// why devs care: ', 'text-accent-2'), s(c.whyDevsCare)),
      ];
      if (c.tryIt) {
        lines.push(blank(), L(s(`┌─ try it (${c.tryIt.lang}) `, 'text-muted'), cmdSeg('[copy]', `copy ${c.id}`, 'text-accent')));
        for (const row of c.tryIt.code.split('\n')) lines.push(L(s('│ ', 'text-muted'), s(row, 'text-green')));
        lines.push(L(s('└─', 'text-muted'), ...(c.tryIt.note ? [dim(` # ${c.tryIt.note}`)] : [])));
      }
      for (const g of c.gotchas) lines.push(L(s('⚠ ', 'text-yellow'), dim(g)));
      lines.push(
        blank(),
        L(link('source', c.source), dim('  ·  '), cmdSeg(saved ? '★ saved (unsave)' : '☆ save', `${saved ? 'unsave' : 'save'} ${c.id}`, saved ? 'text-green' : 'text-accent'), ...(c.status === 'draft' ? [dim('  ·  '), s('draft: not yet verified', 'text-yellow')] : [])),
      );
      return lines;
    },
  },

  news: {
    summary: 'latest news, git log style',
    usage: 'news [-n 10]',
    run: ({ flags }, ctx) => {
      const n = Number(flags.n) || 10;
      const list = ctx.data.cards.filter((c) => c.type === 'news' && c.publishedOn).sort((a, b) => (b.publishedOn! > a.publishedOn! ? 1 : -1)).slice(0, n);
      ctx.setLastList(list.map((c) => c.id));
      return list.map((c, i) =>
        L(s(c.publishedOn!, 'text-yellow'), s(' '), s(`(${c.toolName})`, 'text-accent-2'), s(' '), cmdSeg(c.title, `card ${c.id}`, 'text-text hover:text-accent'), ...(c.badges.includes('breaking') ? [s(' BREAKING', 'text-red')] : []), dim(`  #${i + 1}`)),
      );
    },
  },

  search: {
    summary: 'search tools, cards and free offers',
    usage: 'search <words>',
    aliases: ['grep', 'find'],
    run: ({ pos }, ctx) => {
      const q = pos.join(' ').toLowerCase();
      if (!q) return err('search what? e.g. search mcp');
      const has = (...xs: (string | undefined)[]) => xs.join(' ').toLowerCase().includes(q);
      const tools = ctx.data.tools.filter((t) => has(t.name, t.id, t.tagline, t.tags.join(' '), t.vendor));
      const cards = ctx.data.cards.filter((c) => has(c.title, c.what, c.toolName));
      const free = ctx.data.free.filter((f) => has(f.offer, f.toolId));
      const lines: Line[] = [];
      if (tools.length) lines.push(L(dim(`// tools (${tools.length})`)), ...tools.map((t) => L(s('  '), dot(t.category), cmdSeg(t.name, `open ${t.id}`), dim(`  ${t.tagline}`))));
      if (cards.length) lines.push(L(dim(`// cards (${cards.length})`)), ...cardList(ctx, cards));
      if (free.length) lines.push(L(dim(`// free (${free.length})`)), ...free.map((f) => L(s('  $ ', 'text-green'), cmdSeg(f.toolId, `open ${f.toolId}`), dim(`  ${f.offer}`))));
      return lines.length ? lines : err(`nothing matches "${q}"`);
    },
  },

  free: {
    summary: 'the free radar (filters: tool, --no-card, --kind=free-tier|open-source|student|credits)',
    usage: 'free [tool] [--no-card] [--kind=open-source]',
    complete: () => ['--no-card', '--kind=free-tier', '--kind=open-source', '--kind=student', ...[]],
    run: ({ pos, flags }, ctx) => {
      let list = ctx.data.free;
      if (pos[0]) {
        const t = findTool(ctx, pos[0]);
        if (!t) return notFoundTool(pos[0]);
        list = list.filter((f) => f.toolId === t.id);
      }
      if (flags['no-card']) list = list.filter((f) => !f.needsCard);
      if (typeof flags.kind === 'string') list = list.filter((f) => f.kind === flags.kind);
      const lines: Line[] = [];
      for (const f of list) {
        const tool = ctx.data.tools.find((t) => t.id === f.toolId);
        lines.push(L(s('$ ', 'text-green'), ...cmdPad(tool?.name ?? f.toolId, 20, `open ${f.toolId}`), s(pad(f.kind, 13), 'text-accent-2'), s(f.offer)));
        lines.push(L(s('  └ ', 'text-muted'), dim(`catch: ${f.catch}`)));
      }
      lines.push(L(dim(`${list.length} offer(s) · always check the source before relying on limits`)));
      return lines;
    },
  },

  battles: {
    summary: 'list comparisons',
    run: (_, ctx) => ctx.data.battles.map((b) => L(...cmdPad(b.id, 28, `battle ${b.id}`), s(b.title, 'text-text'), dim(`  ${b.tools.join(' vs ')}`))),
  },

  battle: {
    summary: 'show a comparison',
    usage: 'battle <id>',
    complete: (ctx) => ctx.data.battles.map((b) => b.id),
    run: ({ pos }, ctx) => {
      const b = ctx.data.battles.find((x) => x.id === pos[0]) ?? ctx.data.battles.find((x) => pos[0] && x.id.includes(pos[0]));
      if (!b) return err(`no battle "${pos[0] ?? ''}" — list them with: battles`);
      return renderBattle(b, b.tools, ctx);
    },
  },

  diff: {
    summary: 'compare tools side by side (uses a battle if one exists)',
    usage: 'diff <tool> <tool> [tool…]',
    aliases: ['vs', 'compare'],
    complete: toolIds,
    run: ({ pos }, ctx) => {
      if (pos.length < 2) return err('usage: diff <tool> <tool>   e.g. diff cursor github-copilot');
      const tools = pos.map((p) => findTool(ctx, p));
      const missing = pos.find((_, i) => !tools[i]);
      if (missing) return notFoundTool(missing);
      const ids = tools.map((t) => t!.id);
      const battle = ctx.data.battles.find((b) => ids.every((id) => b.tools.includes(id)));
      if (battle) return [L(dim(`// from battle: `), cmdSeg(battle.title, `battle ${battle.id}`)), ...renderBattle(battle, ids, ctx)];
      // Generic field diff, git style.
      const [a, b] = tools as TermTool[];
      const fields: [string, (t: TermTool) => string][] = [
        ['galaxy', (t) => CATEGORY_LABELS[t.category]],
        ['vendor', (t) => t.vendor],
        ['pricing', (t) => t.pricing.model],
        ['free tier', (t) => (t.pricing.freeTier ? 'yes' : 'no')],
        ['open source', (t) => (t.openSource ? 'yes' : 'no')],
        ['platforms', (t) => t.platforms.join(', ')],
        ['cards', (t) => String(t.cardCount)],
      ];
      const lines: Line[] = [L(s(`--- a/${a.id}`, 'text-red')), L(s(`+++ b/${b.id}`, 'text-green')), L(s(`@@ ${a.name} vs ${b.name} @@`, 'text-accent-2'))];
      for (const [label, get] of fields) {
        const va = get(a);
        const vb = get(b);
        if (va === vb) lines.push(L(dim(`  ${pad(label, 12)} ${va}`)));
        else lines.push(L(s(`- ${pad(label, 12)} ${va}`, 'text-red')), L(s(`+ ${pad(label, 12)} ${vb}`, 'text-green')));
      }
      return lines;
    },
  },

  save: {
    summary: 'save a card to your list',
    usage: 'save <#|card-id>',
    complete: (ctx) => ctx.data.cards.map((c) => c.id),
    run: ({ pos }, ctx) => {
      const c = findCard(ctx, pos[0]);
      if (!c) return err('save which card? e.g. save 2 (after cards)');
      ctx.save(c.id, true);
      return ok(`saved: ${c.title}`);
    },
  },

  unsave: {
    summary: 'remove a card from your saved list',
    usage: 'unsave <#|card-id>',
    run: ({ pos }, ctx) => {
      const c = findCard(ctx, pos[0]);
      if (!c) return err('unsave which card?');
      ctx.save(c.id, false);
      return ok(`removed: ${c.title}`);
    },
  },

  saved: {
    summary: 'list your saved cards',
    run: (_, ctx) => {
      const ids = ctx.saved();
      const list = ctx.data.cards.filter((c) => ids.includes(c.id));
      return list.length ? cardList(ctx, list) : [L(dim('nothing saved yet — try: cards, then save <#>'))];
    },
  },

  copy: {
    summary: "copy a card's snippet to the clipboard",
    usage: 'copy <#|card-id>',
    complete: (ctx) => ctx.data.cards.filter((c) => c.tryIt).map((c) => c.id),
    run: ({ pos }, ctx) => {
      const c = findCard(ctx, pos[0]);
      if (!c) return err('copy which card?');
      if (!c.tryIt) return err('that card has no snippet');
      ctx.copy(c.tryIt.code, 'Snippet copied');
      return ok(`copied ${c.tryIt.code.split('\n').length} line(s) of ${c.tryIt.lang}`);
    },
  },

  cd: {
    summary: 'go to a page: map, feed, content, home',
    usage: 'cd <page>',
    aliases: ['goto'],
    complete: () => Object.keys(PAGES).filter((p) => p !== '~' && p !== '..'),
    run: ({ pos }, ctx) => {
      const [path, query] = (pos[0] ?? 'home').split('?');
      const [page, sub] = path.replace(/^\//, '').split('/');
      let url = PAGES[page || 'home'];
      if (url && sub) {
        if (page === 'tools' && !findTool(ctx, sub)) return notFoundTool(sub);
        url += `/${page === 'tools' ? findTool(ctx, sub)!.id : sub}`;
      }
      if (!url) return err(`cd: ${pos[0]}: no such page — try: ${Object.keys(PAGES).slice(3).join(', ')}`);
      ctx.navigate(url + (query ? `?${query}` : ''));
      return ok(`→ ${url}`);
    },
  },

  map: {
    summary: 'open the galaxy map, optionally at a tool',
    usage: 'map [tool]',
    complete: toolIds,
    run: ({ pos }, ctx) => {
      if (!pos[0]) {
        ctx.navigate('/map');
        return ok('→ /map');
      }
      const t = findTool(ctx, pos[0]);
      if (!t) return notFoundTool(pos[0]);
      ctx.navigate(`/map?tool=${t.id}`);
      return ok(`→ /map?tool=${t.id}`);
    },
  },

  pwd: { summary: 'current page', run: () => [L(location.pathname)] },

  theme: {
    summary: 'switch color theme',
    usage: 'theme <name>',
    complete: (ctx) => ctx.themes.map((t) => t.id),
    run: ({ pos }, ctx) => {
      if (!pos[0]) return ctx.themes.map((t) => L(...cmdPad(t.id, 14, `theme ${t.id}`), dim(t.label)));
      return ctx.setTheme(pos[0]) ? ok(`theme set to ${pos[0]}`) : err(`unknown theme — try: theme`);
    },
  },

  history: {
    summary: 'commands you ran',
    run: (_, ctx) => ctx.history.map((h, i) => L(dim(pad(String(i + 1), 5)), cmdSeg(h, h, 'text-text'))),
  },

  clear: {
    summary: 'clear the screen (Ctrl+L)',
    aliases: ['cls'],
    run: (_, ctx) => {
      ctx.clear();
      return [];
    },
  },

  neofetch: {
    summary: 'system info, explo style',
    run: (_, ctx) => {
      const { tools, cards, free, battles } = ctx.data;
      const art = ['   .-""-.   ', '  / .--. \\  ', ' | ( () ) | ', '  \\ `--` /  ', "   `-..-'   "];
      const info: Line[] = [
        L(s('you', 'text-accent font-bold'), dim('@'), s('exploai', 'text-accent font-bold')),
        L(dim('-----------')),
        L(s('Tools: ', 'text-accent-2'), `${tools.length} in ${CATEGORIES.length} galaxies`),
        L(s('Cards: ', 'text-accent-2'), `${cards.length} (${cards.filter((c) => c.isNew).length} new)`),
        L(s('Free:  ', 'text-accent-2'), `${free.length} offers`),
        L(s('Duels: ', 'text-accent-2'), `${battles.length} battles`),
        L(s('Saved: ', 'text-accent-2'), `${ctx.saved().length} cards`),
        L(s('Cost:  ', 'text-accent-2'), s('₹0', 'text-green')),
      ];
      return info.map((l, i) => [s(art[i] ?? ' '.repeat(12), 'text-accent'), s('  '), ...l]);
    },
  },

  whoami: { summary: 'who are you?', run: () => [L('a developer who explores instead of scrolling. ', dim('good choice.'))] },
  echo: { summary: 'print text', run: ({ pos }) => [L(pos.join(' '))] },
  date: { summary: 'print the date', run: () => [L(new Date().toString())] },
  sudo: { summary: 'nope', run: () => err('nice try. this incident will be reported to /dev/null.') },
  exit: {
    summary: 'close the terminal',
    aliases: ['quit', 'q'],
    run: (_, ctx) => {
      if (ctx.close) {
        ctx.close();
        return [];
      }
      return [L(dim('there is no exit. only exploration.'))];
    },
  },
};

function renderBattle(b: Battle, show: string[], ctx: Ctx): Line[] {
  const idx = show.map((id) => b.tools.indexOf(id));
  const name = (id: string) => ctx.data.tools.find((t) => t.id === id)?.name ?? id;
  const lines: Line[] = [L(s(b.title, 'font-bold text-text')), L(dim(b.job))];
  for (const row of b.rows) {
    lines.push(blank(), L(s(`## ${row.label}`, 'text-accent-2')));
    idx.forEach((i, k) => {
      const id = show[k];
      const win = row.winner === id;
      lines.push(L(s('  '), ...cmdPad(name(id), 18, `open ${id}`), s(win ? '★ ' : '  ', 'text-yellow'), s(row.values[i], win ? 'text-text' : 'text-muted')));
    });
  }
  lines.push(blank(), L(s('verdict: ', 'text-green'), s(b.verdict)));
  return lines;
}

// ─── resolution, pipes, completion ─────────────────────────────

function resolve(name: string): { name: string; cmd: Cmd } | undefined {
  const k = name.toLowerCase();
  if (COMMANDS[k]) return { name: k, cmd: COMMANDS[k] };
  for (const [n, c] of Object.entries(COMMANDS)) if (c.aliases?.includes(k)) return { name: n, cmd: c };
}

function applyPipe(lines: Line[], stage: string[]): Line[] | string {
  const [name, ...rest] = stage;
  const a = parseArgs(rest);
  switch (name) {
    case 'grep': {
      const invert = !!a.flags.v;
      const q = a.pos.join(' ').toLowerCase();
      return lines.filter((l) => lineText(l).toLowerCase().includes(q) !== invert);
    }
    case 'head':
      return lines.slice(0, Number(a.flags.n ?? a.pos[0]) || 10);
    case 'tail':
      return lines.slice(-(Number(a.flags.n ?? a.pos[0]) || 10));
    case 'wc':
      return [L(String(lines.length))];
    case 'sort':
      return [...lines].sort((x, y) => lineText(x).localeCompare(lineText(y)) * (a.flags.r ? -1 : 1));
    default:
      return `${name}: not supported in pipes (try grep, head, tail, sort, wc)`;
  }
}

export async function execute(input: string, ctx: Ctx): Promise<Line[]> {
  const stages = input.split('|').map((p) => tokenize(p.trim()));
  const [first, ...pipes] = stages;
  if (!first.length) return [];
  const found = resolve(first[0]);
  if (!found) {
    const guess = Object.keys(COMMANDS).find((n) => n.startsWith(first[0].slice(0, 2)));
    return [L(s('✗ ', 'text-red'), `command not found: ${first[0]}`, ...(guess ? [dim(' — did you mean '), cmdSeg(guess, guess), dim('?')] : [dim(' — try '), cmdSeg('help', 'help')]))];
  }
  let lines = await found.cmd.run(parseArgs(first.slice(1)), ctx);
  for (const stage of pipes) {
    if (!stage.length) continue;
    const r = applyPipe(lines, stage);
    if (typeof r === 'string') return err(r);
    lines = r;
  }
  return lines;
}

/** Tab completion: returns candidates for the word under the cursor (end of input). */
export function complete(input: string, ctx: Ctx): { replace: string; options: string[] } {
  const segment = input.slice(input.lastIndexOf('|') + 1);
  const endsWithSpace = /\s$/.test(segment);
  const tokens = tokenize(segment);
  const current = endsWithSpace ? '' : (tokens.pop() ?? '');
  let pool: string[];
  if (tokens.length === 0) {
    const inPipe = input.includes('|');
    pool = inPipe ? ['grep', 'head', 'tail', 'sort', 'wc'] : Object.keys(COMMANDS);
  } else {
    const found = resolve(tokens[0]);
    pool = found?.cmd.complete?.(ctx, tokens.length - 1) ?? [];
  }
  const options = [...new Set(pool)].filter((o) => o.startsWith(current)).sort();
  return { replace: current, options };
}

export function commonPrefix(xs: string[]) {
  if (!xs.length) return '';
  let p = xs[0];
  for (const x of xs) while (!x.startsWith(p)) p = p.slice(0, -1);
  return p;
}
