import path from 'path';
import { createHash } from 'node:crypto';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

import runtimeErrorOverlay from '@replit/vite-plugin-runtime-error-modal';

const rawPort = process.env.PORT ?? '5173';
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH ?? '/';

// Precache the production bundle so the installed app can reopen offline.
const offlineApp = () => ({
  name: 'subzero-offline-app',
  apply: 'build' as const,
  generateBundle(_options: unknown, bundle: Record<string, unknown>) {
    const files = [...new Set(['index.html', 'manifest.json', 'manifest.webmanifest', 'icon-192.png',
      'icon-512.png', 'subzero-mark.svg', 'favicon.svg', ...Object.keys(bundle)])];
    const version = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 12);
    const script = `
const scope = self.registration.scope;
const prefix = 'subzero-offline-' + encodeURIComponent(scope) + '-';
const cacheName = prefix + '${version}';
const files = ${JSON.stringify(files)}.map(file => new URL(file, scope).href);
const stockImages = ['spider-landscape.jpg', 'spider-portrait.png'].map(file => new URL(file, scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => response.ok ? response : caches.match(new URL('index.html', scope).href, {cacheName}).then(cached => cached || response)).catch(() => caches.match(new URL('index.html', scope).href, {cacheName})));
  } else if (files.includes(request.url)) {
    event.respondWith(caches.match(request, {cacheName}).then(cached => cached || fetch(request)));
  } else if (stockImages.includes(request.url)) {
    event.respondWith(caches.open(cacheName).then(async cache => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    }));
  }
});`;
    (this as unknown as { emitFile: (file: { type: 'asset'; fileName: string; source: string }) => void })
      .emitFile({ type: 'asset', fileName: 'sw.js', source: script });
  },
});

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss(),
    offlineApp(),
    ...(process.env.REPL_ID !== undefined ? [runtimeErrorOverlay()] : []),
    ...(process.env.NODE_ENV !== 'production' &&
    process.env.REPL_ID !== undefined
      ? [
          await import('@replit/vite-plugin-cartographer').then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, '..'),
            }),
          ),
          await import('@replit/vite-plugin-dev-banner').then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'attached_assets',
      ),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
