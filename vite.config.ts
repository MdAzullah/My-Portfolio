import { createServer, defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';

/** Heading font as part of the page, so the name never shows in another font first. */
const headingFont = () => [500, 600, 700].map((w) => {
  const file = readFileSync(`node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-${w}-normal.woff2`, 'base64');
  return `@font-face{font-family:"Barlow Condensed";font-weight:${w};src:url(data:font/woff2;base64,${file}) format("woff2")}`;
}).join('');

/** Puts the finished page into index.html, so visitors see the real design at once and not an empty or plain page while the code loads. */
function prerender(): Plugin {
  return {
    name: 'prerender',
    transformIndexHtml: {
      order: 'post', // after Vite has rewritten the addresses in index.html; those in the prepared page are already right
      async handler(html, { server }) {
        // own cache folder: with the shared one, building would delete the files a running `npm run dev` needs for the robots
        const s = server ?? (await createServer({ cacheDir: 'node_modules/.vite-prerender', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } }));
        try {
          const { page } = (await s.ssrLoadModule('/src/prerender.tsx')) as { page: () => string };
          const css = server && ((await s.ssrLoadModule('/src/index.css?inline')) as { default: string }).default;
          return {
            html: html.replace('<!--page-->', page),
            // the dev server would add the styles only once the code has loaded
            tags: [
              { tag: 'style', children: headingFont(), injectTo: 'head' as const },
              ...(css ? [{ tag: 'style', attrs: { id: 'dev-css' }, children: css, injectTo: 'head' as const }] : []),
            ],
          };
        } finally {
          if (!server) await s.close();
        }
      },
    },
    // built page: the styles go into the page itself (about 7 kB), so text and design arrive together
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = bundle['index.html'];
      if (html?.type !== 'asset') return;
      html.source = String(html.source).replace(/<link rel="stylesheet"[^>]*href="[^"]*\/(assets\/[^"]+\.css)">/g, (link, name: string) => {
        const css = bundle[name];
        if (css?.type !== 'asset') return link;
        delete bundle[name];
        return `<style>${String(css.source)}</style>`;
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  base: '/My-Portfolio/', // GitHub Pages serves at mdazullah.github.io/My-Portfolio/
  plugins: [react(), prerender()],
  optimizeDeps: {
    exclude: ['lucide-react'],
    // used only by the robots' background thread: prepared at start-up, or the first visit after 'npm run dev' reloads halfway
    include: ['three', 'three/examples/jsm/loaders/GLTFLoader.js', 'three/examples/jsm/libs/meshopt_decoder.module.js', 'three/examples/jsm/environments/RoomEnvironment.js'],
  },
});
