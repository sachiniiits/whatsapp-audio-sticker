import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { nodePolyfills } from 'vite-plugin-node-polyfills';

const stubs = fileURLToPath(new URL('./src/shims/node-stubs.js', import.meta.url));
const ws = fileURLToPath(new URL('./src/shims/ws.js', import.meta.url));
const optional = fileURLToPath(new URL('./src/shims/optional-missing.js', import.meta.url));
const asyncHooks = fileURLToPath(new URL('./src/shims/async-hooks.js', import.meta.url));

// Link previews (WhatsApp, X, Facebook, Telegram, iMessage) need absolute URLs. On Vercel the
// production domain comes from its built-in VERCEL_PROJECT_PRODUCTION_URL; SITE_URL overrides
// it (e.g. a custom domain). Without either, the tags fall back to relative paths.
const SITE = {
  name: 'WhatsApp Audio Stickers',
  title: 'WhatsApp Audio Stickers: create stickers with sound',
  description: 'Turn any video into an animated WhatsApp sticker that plays its sound. Free, no app, runs in your browser.',
  image: '/og-image.jpg?v=2', // bump when the image changes so link previews refetch it
  imageAlt: 'WhatsApp Audio Stickers: create stickers with sound',
};
function siteUrl() {
  const raw = process.env.SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || '';
  if (!raw) return '';
  return (raw.startsWith('http') ? raw : `https://${raw}`).replace(/\/+$/, '');
}
function linkPreviewTags() {
  return {
    name: 'link-preview-tags',
    transformIndexHtml() {
      const base = siteUrl();
      const abs = (path) => `${base}${path}`;
      const meta = (attrs) => ({ tag: 'meta', attrs, injectTo: 'head' });
      const tags = [
        meta({ property: 'og:type', content: 'website' }),
        meta({ property: 'og:site_name', content: SITE.name }),
        meta({ property: 'og:title', content: SITE.title }),
        meta({ property: 'og:description', content: SITE.description }),
        meta({ property: 'og:image', content: abs(SITE.image) }),
        meta({ property: 'og:image:type', content: 'image/jpeg' }),
        meta({ property: 'og:image:width', content: '1200' }),
        meta({ property: 'og:image:height', content: '630' }),
        meta({ property: 'og:image:alt', content: SITE.imageAlt }),
        meta({ name: 'twitter:card', content: 'summary_large_image' }),
        meta({ name: 'twitter:title', content: SITE.title }),
        meta({ name: 'twitter:description', content: SITE.description }),
        meta({ name: 'twitter:image', content: abs(SITE.image) }),
      ];
      if (base) {
        tags.push(meta({ property: 'og:url', content: `${base}/` }));
        tags.push({ tag: 'link', attrs: { rel: 'canonical', href: `${base}/` }, injectTo: 'head' });
      }
      return tags;
    },
  };
}

// Everything runs in the browser: Baileys (WhatsApp) + ffmpeg.wasm. No server.
// `--mode phone` serves over HTTPS on your local network (self-signed certificate) so you can
// test on a phone: WebCrypto, which linking and sending need, only works on secure pages.
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    linkPreviewTags(),
    mode === 'phone' && basicSsl({ name: 'whatsapp-audio-stickers' }),
    nodePolyfills({
      include: ['buffer', 'crypto', 'events', 'util', 'zlib', 'url', 'path', 'process', 'assert', 'string_decoder'],
      globals: { Buffer: true, process: true, global: true },
      protocolImports: true,
    }),
  ],
  resolve: {
    alias: [
      { find: /^ws$/, replacement: ws },
      { find: /^(node:)?async_hooks$/, replacement: asyncHooks },
      { find: /^(sharp|jimp|audio-decode|link-preview-js|music-metadata)$/, replacement: optional },
      { find: /^(node:)?stream$/, replacement: 'stream-browserify' },
      { find: /^(node:)?(fs|fs\/promises|child_process|net|http|https|os|stream\/promises)$/, replacement: stubs },
    ],
  },
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'],
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 6000,
  },
  worker: { format: 'es' },
  server: mode === 'phone' ? { host: true, port: 5443 } : {},
  preview: mode === 'phone' ? { host: true, port: 4443 } : {},
}));
