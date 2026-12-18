/**
 * npm run validate — checks every file in content/ against src/lib/schema.ts
 * plus rules a schema can't see: ids match file names, ids are unique,
 * cross-references point at real tools, dates aren't in the future.
 *
 * Exit code 1 on any error (used by CI). Warnings never fail the run.
 * Flags:  --quiet  only print problems and the summary
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { toolSchema, cardSchema, freeSchema, battleSchema, CATEGORIES } from '../src/lib/schema.ts';

const ROOT = join(import.meta.dirname, '..', 'content');
const quiet = process.argv.includes('--quiet');
const color = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code: number) => (s: string | number) => (color ? `\x1b[${code}m${s}\x1b[0m` : String(s));
const red = paint(31), green = paint(32), yellow = paint(33), cyan = paint(36), dim = paint(2), bold = paint(1);

type Problem = { file: string; msg: string };
const errors: Problem[] = [];
const warnings: Problem[] = [];
const today = new Date().toISOString().slice(0, 10);

type Collection = 'tools' | 'cards' | 'free' | 'battles';
const schemas = { tools: toolSchema, cards: cardSchema, free: freeSchema, battles: battleSchema } as const;

function load(collection: Collection) {
  const dir = join(ROOT, collection);
  if (!existsSync(dir)) return [];
  const out: { file: string; data: any }[] = [];
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const file = `${collection}/${name}`;
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(join(dir, name), 'utf8'));
    } catch (e) {
      errors.push({ file, msg: `invalid JSON — ${(e as Error).message}` });
      continue;
    }
    const parsed = schemas[collection].safeParse(raw);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push({ file, msg: `${issue.path.join('.') || '(root)'}: ${issue.message}` });
      }
      continue;
    }
    const data = parsed.data as { id: string };
    if (data.id !== basename(name, '.json')) {
      errors.push({ file, msg: `id "${data.id}" must match the file name "${basename(name, '.json')}"` });
    }
    out.push({ file, data });
  }
  return out;
}

const tools = load('tools');
const cards = load('cards');
const free = load('free');
const battles = load('battles');

// Unique ids per collection (file names already guarantee this, but titles can collide).
const seenTitles = new Map<string, string>();
for (const c of cards) {
  const key = c.data.title.toLowerCase();
  if (seenTitles.has(key)) warnings.push({ file: c.file, msg: `same title as ${seenTitles.get(key)}` });
  else seenTitles.set(key, c.file);
}

// Cross-references.
const toolIds = new Set(tools.map((t) => t.data.id as string));
const ref = (file: string, field: string, id: string) => {
  if (!toolIds.has(id)) errors.push({ file, msg: `${field}: unknown tool "${id}"` });
};
for (const t of tools) {
  for (const alt of t.data.alternatives) {
    ref(t.file, 'alternatives', alt);
    if (alt === t.data.id) errors.push({ file: t.file, msg: 'a tool cannot be its own alternative' });
  }
}
for (const c of cards) ref(c.file, 'toolId', c.data.toolId);
for (const f of free) ref(f.file, 'toolId', f.data.toolId);
for (const b of battles) {
  b.data.tools.forEach((id: string) => ref(b.file, 'tools', id));
  if (new Set(b.data.tools).size !== b.data.tools.length) errors.push({ file: b.file, msg: 'tools contains duplicates' });
}

// Dates.
const checkDate = (file: string, field: string, d?: string | null) => {
  if (d && d > today) warnings.push({ file, msg: `${field} ${d} is in the future` });
};
for (const t of tools) checkDate(t.file, 'updatedAt', t.data.updatedAt);
for (const c of cards) {
  checkDate(c.file, 'publishedOn', c.data.publishedOn);
  checkDate(c.file, 'verifiedOn', c.data.verifiedOn);
  if (c.data.triedIt && c.data.status !== 'verified') {
    warnings.push({ file: c.file, msg: 'triedIt is true but status is still draft' });
  }
}
for (const f of free) {
  if (f.data.expires && f.data.expires < today) warnings.push({ file: f.file, msg: `offer expired on ${f.data.expires}` });
}

// Coverage hints.
const cardsPerTool = new Map<string, number>();
for (const c of cards) cardsPerTool.set(c.data.toolId, (cardsPerTool.get(c.data.toolId) ?? 0) + 1);
const toolsWithoutCards = tools.filter((t) => !cardsPerTool.has(t.data.id)).map((t) => t.data.id);

// ─── report ────────────────────────────────────────────────────
const all = [...tools, ...cards, ...free, ...battles];
const verified = all.filter((x) => x.data.status === 'verified').length;

const print = (list: Problem[], tag: string) => {
  for (const p of list) console.log(`${tag} ${cyan(p.file)} ${dim('→')} ${p.msg}`);
};
print(errors, red('✗ error  '));
print(warnings, yellow('! warning'));

if (!quiet) {
  console.log('');
  console.log(bold('content/'));
  const row = (name: string, n: number, extra = '') => console.log(`  ${name.padEnd(9)} ${String(n).padStart(4)}  ${dim(extra)}`);
  row('tools', tools.length, `${CATEGORIES.filter((c) => tools.some((t) => t.data.category === c)).length}/${CATEGORIES.length} categories covered`);
  row('cards', cards.length, `${cardsPerTool.size} tools have cards`);
  row('free', free.length);
  row('battles', battles.length);
  console.log(`  ${dim('review')}    ${green(verified)} verified · ${yellow(all.length - verified)} draft`);
  if (toolsWithoutCards.length) {
    console.log(dim(`  tools without cards (${toolsWithoutCards.length}): ${toolsWithoutCards.join(', ')}`));
  }
}

console.log('');
if (errors.length) {
  console.log(red(bold(`✗ ${errors.length} error(s)`)) + dim(`, ${warnings.length} warning(s)`));
  process.exit(1);
}
console.log(green(bold('✓ content is valid')) + dim(` — ${all.length} files, ${warnings.length} warning(s)`));
