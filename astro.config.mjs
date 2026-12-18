// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// Static site: deploys free to Cloudflare Pages (output: dist/).
export default defineConfig({
  // Replace with the real URL once the Cloudflare Pages project exists.
  site: 'https://ai-explore.pages.dev',
  output: 'static',
  integrations: [react(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
