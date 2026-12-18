# AI Explore — Project Plan

> Working name. Final name to be picked before launch (see §11).

## 1. Vision

An **engaging, interactive place for developers to explore AI tools, new features, news and free offers**, built as a playground instead of a news feed.
Every item answers three questions: **What is it? Why should a developer care? How do I try it right now?**

**Tagline idea:** *"Don't read about AI tools. Explore them."*

## 2. Who it's for

| User | What they want |
|---|---|
| Students / beginners | Know which AI tools exist, what's free, how to start |
| Working developers | Stay updated on *their* stack without reading 20 blogs |
| Tech leads / teams | Compare tools, track price and feature changes |
| Colleges (e.g. NITP) | Learning paths for students (later) |

## 3. Core principles

1. **₹0 to build and run**: free tiers only (see §7).
2. **Engaging, not a link list**: cards, map, swipes, challenges.
3. **Trustworthy**: every card has a source, a "verified on" date, and is reviewed by a human before it goes live.
4. **Hands-on**: every feature card has a snippet, command or prompt to try it.
5. **Personal**: show what matters for *your* stack first.
6. **Very interactive, developer-first UI/UX**: a non-negotiable rule. Every screen must feel like a tool developers love using (see §3.1).

## 3.1 Developer-first UX (non-negotiable)

**Rule:** if a screen could be a plain list of links, redesign it until it's interactive.

### Interaction
- **Command palette (`Ctrl/Cmd + K`)**: jump to any tool, card, filter, theme or action.
- **Keyboard-first:** `J/K` next/prev, `S` save, `T` tried it, `C` copy snippet, `/` search, `G M` go to map, `?` shortcuts overlay. Optional Vim mode.
- **Terminal mode:** a built-in CLI to explore, e.g. `explore> free --category llm --no-card`, `diff cursor copilot`, `stack add react`. Tab-completion and history.
- **Spring-physics swipes and drag** at 60fps, with `prefers-reduced-motion` respected.
- **Every state in the URL:** filters, open card and comparisons are shareable deep links.
- **Instant feel:** content preloaded, page transitions under 100ms, works offline.

### Developer-native visuals
- **Syntax-highlighted snippets** (Shiki) with one-click copy, plus tabs for `curl / JS / Python` where relevant.
- **Git-diff changelog:** "what changed" shown as green/red diff lines; tool history shown as a `git log` timeline.
- **Contribution-style heatmap** for your streak (like GitHub's).
- **VS Code-style status bar:** stack, streak, XP, current theme.
- **Split-pane compare** for Battle Cards, like a diff viewer.
- **Dev themes:** Dark, Light, Tokyo Night, Dracula, Catppuccin, GitHub. Monospace accents and clean type.

### Open by design
- **`{ }` View JSON** on every card: see the raw data.
- **"Edit on GitHub"** on every card: fix or add content via pull request.
- **Public JSON feed + RSS** of all content (free, static files).
- **README badges/widgets:** e.g. "Tool of the week" embed.

### Delight
- Dev-humor achievements ("Works on my machine", "10x Swiper", "Merged to main").
- Easter eggs in terminal mode (`sudo`, Konami code).
- Confetti only for real milestones, never spam.

### Never
- No signup wall, no pop-ups, no autoplay, no dark patterns, no clickbait titles, no infinite-scroll traps.

## 4. Features by version

### v1 — Launch (MVP)

| # | Feature | Description |
|---|---|---|
| 1 | **Galaxy Map** | Home screen. Tools are planets grouped by category. Planets with new updates glow/pulse. Click → tool page. |
| 2 | **Swipe Cards** | Feed of new features as cards. Right = save to My Stack, left = skip, up = "tried it". Works with mouse, keyboard and touch. |
| 3 | **Feature card** | Title, 2-line "what it is", "why devs care", copy-paste snippet, tags (free / paid / beta), source link, verified date. |
| 4 | **Free Radar** | All free tiers, credits, open models, student offers. Filters: category, "no card needed", expiry. Shows "the catch". |
| 5 | **Tool pages** | One page per tool (`/tools/claude-code`): overview, pricing, free tier, latest features timeline, alternatives. SEO pages. |
| 6 | **Battle Cards** | Side-by-side comparisons (e.g. coding agents) for a specific job. |
| 7 | **My Stack** | Pick your languages/frameworks/tools during onboarding. Feed and map are ranked by it. Saved cards live here. Stored in localStorage. |
| 8 | **Streaks & XP** | XP for swiping, trying and completing challenges. Daily streak. Badges. All local in v1. |
| 9 | **Search** | Instant in-browser search over the open JSON feed (`/api/explore.json`), plus ⌘K. No extra dependency; Pagefind stays an option if content grows large. |
| 10 | **Share cards** | Each card/tool has a nice preview image for X, LinkedIn and WhatsApp. |
| 11 | **PWA** | Installable on phone, works offline for already-loaded content. |
| 12 | **Dev themes, accessible, fast** | Dark, light and dev themes (Tokyo Night, Dracula, …). Lighthouse 90+. |
| 13 | **Command palette + keyboard shortcuts** | `Ctrl/Cmd + K` for everything, full keyboard navigation, `?` overlay. |
| 14 | **Terminal mode** | Explore everything through a built-in CLI with tab-completion. |
| 15 | **Git-style visuals** | Diff-style "what's new", `git log` tool timelines, streak heatmap, status bar. |
| 16 | **Open data** | "View JSON" and "Edit on GitHub" on every card, plus a public JSON feed and RSS. |

### v2 — Auto-updating & community

- Auto-update pipeline (GitHub Actions + free LLM → PR → review → live)
- **"What changed for my stack"** since your last visit (new features, price changes, deprecations)
- **Hype meter**: "useful vs hype" votes
- GitHub login (Supabase) so progress syncs across devices
- Weekly email digest
- **Daily Drop**: a 60-second story-style recap of the day
- **Recipe library**: CLAUDE.md files, Cursor rules, MCP configs, prompt templates
- Trackers: model prices/limits, free-tier expiry dates

### v3 — Deeper learning & reach

- Try-in-browser sandbox (StackBlitz embeds) on cards
- **Learning paths** ("Build your first AI agent in 7 days")
- **Try-it challenges** with community submissions + leaderboard
- **Ask Explore**: chat grounded only in the verified database
- Audio brief (browser text-to-speech)
- Browser new-tab extension, VS Code extension, Telegram/Discord bot
- Cost calculator ("what would my app cost on model X vs Y?")
- Optional: Pro plan, team/college plans, labeled sponsors

## 5. Content categories (planets)

1. **Coding agents & AI IDEs**: Claude Code, Cursor, GitHub Copilot, Windsurf, Codex, Gemini CLI, etc.
2. **LLM APIs**: Anthropic, OpenAI, Google, Mistral, DeepSeek, Groq, OpenRouter
3. **Open & local models**: Llama, Qwen, Gemma, Ollama, LM Studio
4. **Agents & MCP**: agent SDKs, LangGraph, CrewAI, MCP servers
5. **Dev infra for AI**: vector DBs, evals, observability, RAG tools
6. **Image & video**
7. **Voice & audio**
8. **Design & UI generators**: v0, Bolt, Lovable, etc.
9. **Free stuff**: credits, student packs, open-source

**v1 seed target:** ~50 tools, ~120 feature cards, ~40 free-radar entries, 5 battle cards.

## 6. Content model (JSON in the repo)

```jsonc
// content/tools/claude-code.json
{
  "id": "claude-code",
  "name": "Claude Code",
  "category": "coding-agents",
  "url": "https://...",
  "pricing": { "free": false, "freeTier": "…", "paidFrom": "…" },
  "tags": ["cli", "agent", "ide"],
  "alternatives": ["cursor", "copilot"],
  "updatedAt": "2026-12-18"
}

// content/cards/2026-12-18-claude-code-xyz.json
{
  "id": "2026-12-18-claude-code-xyz",
  "toolId": "claude-code",
  "type": "feature",            // feature | news | free | tip
  "title": "…",
  "what": "One or two lines.",
  "whyDevsCare": "One or two lines.",
  "tryIt": { "lang": "bash", "code": "…" },
  "badges": ["free", "beta"],
  "stacks": ["any"],            // react, python, mobile, …
  "source": "https://…",
  "verifiedOn": "2026-12-18",
  "triedIt": true,
  "gotchas": ["Needs paid plan"]
}

// content/free/*.json → { toolId, offer, catch, needsCard, expires, source }
// content/battles/*.json → { title, job, tools[], rows[] }
```

## 7. Tech stack (all free)

| Layer | Choice |
|---|---|
| Framework | **Astro** (static, fast, great SEO) + **React islands** for interactive parts |
| Styling | Tailwind CSS |
| Animation | Framer Motion (swipes), Canvas/D3 or `react-force-graph` (galaxy map) |
| Search | Pagefind |
| Hosting | **Cloudflare Pages** (free, commercial use allowed) |
| Analytics | Cloudflare Web Analytics |
| Share images | Satori (generated at build time) |
| PWA | `@vite-pwa/astro` |
| v2 auth/DB | Supabase free tier |
| v2 pipeline | GitHub Actions + RSS / GitHub Releases API / HN API + Gemini free tier, Groq or local Ollama |
| v2 email | Brevo or Resend free tier |
| Domain | `*.pages.dev` free (custom domain optional, ~₹800/yr) |

## 8. Folder structure (planned)

```
AI_Explore/
├─ content/            # tools, cards, free, battles (JSON)
├─ src/
│  ├─ components/      # GalaxyMap, SwipeDeck, FeatureCard, FreeRadar, BattleCard…
│  ├─ layouts/
│  ├─ pages/           # index, feed, free, tools/[id], battles/[id], stack
│  ├─ lib/             # content loading, XP/streak logic, localStorage
│  └─ styles/
├─ scripts/            # content validation, (v2) pipeline scripts
├─ public/             # icons, manifest
├─ .github/workflows/  # build checks, (v2) scheduled content pipeline
└─ PLAN.md
```

## 9. Content workflow

**v1 (manual + Claude sessions):**
1. Research session → draft cards as JSON
2. Validate (schema script) → review → commit → auto-deploy

**v2 (automated):**
1. GitHub Actions on a schedule
2. Fetch sources (changelogs, releases, RSS, HN)
3. Free LLM drafts cards
4. Opens a pull request
5. You review and merge → Cloudflare deploys

**Rules:** summaries in our own words, always cite the source, tool logos only to identify tools, sponsored content clearly labeled.

## 10. Milestones (v1)

| Phase | What | Done when |
|---|---|---|
| **0. Setup** | Astro + Tailwind + repo + Cloudflare Pages deploy | "Hello" page live on `*.pages.dev` |
| **1. Content** | Schema + validation script + seed content (§5 targets) | `npm run validate` passes |
| **2. Core UI** | Design system + dev themes, Feature Card, Swipe Deck, Galaxy Map, command palette, keyboard shortcuts | Can swipe, explore the map and do everything from the keyboard |
| **2b. Terminal mode** | CLI explorer with commands, tab-completion, history | Can browse tools, free offers and comparisons from the terminal |
| **3. Pages** | Tool pages, Free Radar, Battle Cards, Search | All pages navigable |
| **4. Personal** | Onboarding, My Stack, XP/streaks/badges | Feed ranked by stack |
| **5. Polish** | PWA, share images, dark mode, accessibility, performance | Lighthouse 90+, installable |
| **6. Launch** | Landing page, privacy/terms, analytics, name + logo | Public link shared |

**Launch places:** LinkedIn, X, Reddit (r/webdev, r/LocalLLaMA, etc.), Product Hunt, Hacker News "Show HN", college groups.

## 11. Decisions still open

- [ ] Final name (ideas: *AI Orbit*, *DevGalaxy*, *StackDrop*, *Promptverse*; check domain/handle availability)
- [ ] Visual style (e.g. dark space theme vs clean light theme)
- [ ] Public or private GitHub repo (public = unlimited free Actions minutes)
- [ ] Which free LLM for the v2 pipeline

## 12. Success metrics

- Weekly returning users
- Cards swiped / saved per visit
- "Tried it" clicks and snippet copies
- Shares of cards
- Streak length
