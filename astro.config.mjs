import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://tdorffer.com',
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  integrations: [mdx(), sitemap()],
  build: {
    // every page's CSS is small; inlining it removes the only render-blocking request
    inlineStylesheets: 'always',
    format: 'directory',
  },
  vite: {
    build: { assetsInlineLimit: 0 },
  },
});
