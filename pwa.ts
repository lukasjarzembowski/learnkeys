/**
 * Makes the app installable and usable offline, without an extra library.
 *
 * At build time this Vite plugin writes `sw.js`, a "service worker": a small
 * script the browser keeps running in the background. It stores every file of
 * the app in the browser's cache, so the app opens without internet.
 * The file list and a version number are filled in automatically on each build.
 */
import { readdirSync } from 'node:fs';
import type { Plugin } from 'vite';

/** The service worker source, for a given version and list of files to keep offline. */
export function serviceWorkerSource(version: string, files: readonly string[]): string {
  return `// Generated at build time by pwa.ts. Do not edit.
const CACHE = 'key-trainer-${version}';
const FILES = ${JSON.stringify(['./', ...files])};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('key-trainer-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // Only this app's own files. GitHub sync requests always go to the network.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // Pages: try the network first (to get updates), fall back to the saved copy offline.
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./', copy));
          return res;
        })
        .catch(() => caches.match('./')),
    );
    return;
  }
  // Scripts, styles, icons: their names change with every build, so the saved copy is always right.
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
`;
}

export function pwaPlugin(): Plugin {
  return {
    name: 'key-trainer-pwa',
    apply: 'build',
    generateBundle(_options, bundle) {
      // Built files (scripts, styles, index.html) plus everything in public/ (icons, manifest).
      const files = [...Object.keys(bundle), ...readdirSync('public')]
        .filter((f) => f !== 'sw.js' && !f.endsWith('.map'))
        .sort();
      const version = Date.now().toString(36);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorkerSource(version, files) });
    },
  };
}
