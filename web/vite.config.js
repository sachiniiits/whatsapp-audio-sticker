import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { nodePolyfills } from 'vite-plugin-node-polyfills';

const stubs = fileURLToPath(new URL('./src/shims/node-stubs.js', import.meta.url));
const ws = fileURLToPath(new URL('./src/shims/ws.js', import.meta.url));
const optional = fileURLToPath(new URL('./src/shims/optional-missing.js', import.meta.url));
const asyncHooks = fileURLToPath(new URL('./src/shims/async-hooks.js', import.meta.url));

// Everything runs in the browser: Baileys (WhatsApp) + ffmpeg.wasm. No server.
export default defineConfig({
  plugins: [
    react(),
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
});
