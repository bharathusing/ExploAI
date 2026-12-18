# ai/explore

> Don't read about AI tools. Explore them.

An interactive, developer-first playground for AI tools, new features and free offers.
Keyboard-first, open data, zero fluff. Built and hosted for ₹0.

See [PLAN.md](PLAN.md) for the full product plan.

## Run locally

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # static site → dist/
npm run preview    # serve dist/ locally
npm run validate   # check content/ against the schemas
```

Requires Node 20+.

## Stack

Astro (static) · React islands · Tailwind CSS v4 · TypeScript · Cloudflare Pages (free)

## Project layout

```
content/          JSON content (tools, cards, free, battles)
src/components/   React islands (TerminalHero, ThemeSwitcher, StatusBar, …)
src/layouts/      Page shell
src/lib/          Shared logic (themes, later: content, XP, storage)
src/pages/        Routes
src/styles/       Global CSS + theme variables
public/           Static assets
```

## Themes

Defined as CSS variables in `src/styles/global.css` and listed in `src/lib/theme.ts`.
To add a theme: add one `[data-theme="…"]` block, one entry in `THEMES`, and the id in the inline script in `src/layouts/Base.astro`.

## Deploy (free) to Cloudflare Pages

**Option A: connect GitHub (recommended, auto-deploys on every push)**

1. Push this repo to GitHub.
2. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git.
3. Build command: `npm run build` · Output directory: `dist` · Env var: `NODE_VERSION=22`.
4. Update `site` in `astro.config.mjs` to your `*.pages.dev` URL.

**Option B: deploy from your machine**

```bash
npx wrangler login
npm run deploy
```
