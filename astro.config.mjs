import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://tdorffer.com',
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  // v3, M4.1: the demos moved from /projects/* to /lab/*; every old URL keeps working
  redirects: {
    '/projects/pinn-playground': '/lab/pinn-playground/',
    '/projects/rag-scientific-ml': '/lab/ask-the-papers/',
    '/projects/fno-vs-solver': '/lab/operator-vs-solver/',
    '/projects/fluid-playground': '/lab/fluid-playground/',
    '/projects/optimizer-race': '/lab/optimizer-race/',
    '/projects': '/lab/',
  },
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
