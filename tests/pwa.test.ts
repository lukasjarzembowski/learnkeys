/**
 * Installable app (PWA): the manifest and the generated service worker.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { serviceWorkerSource } from '../pwa';

describe('web app manifest', () => {
  const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
  it('can be installed as a standalone app that works from any sub-folder', () => {
    expect(m.name).toBe('Key Trainer');
    expect(m.display).toBe('standalone');
    expect(m.start_url).toBe('./');
    expect(m.scope).toBe('./');
  });
  it('has 192 px and 512 px icons that exist', () => {
    const sizes = m.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    for (const i of m.icons) expect(() => readFileSync(`public/${i.src}`)).not.toThrow();
  });
});

describe('service worker', () => {
  const sw = serviceWorkerSource('v1', ['assets/index-abc.js', 'icon-192.png']);
  it('stores the app shell and every listed file for offline use', () => {
    expect(sw).toContain('"./","assets/index-abc.js","icon-192.png"');
    expect(sw).toContain("const CACHE = 'key-trainer-v1'");
  });
  it('never caches requests to other sites (GitHub sync stays live)', () => {
    expect(sw).toContain('url.origin !== self.location.origin');
  });
  it('is valid JavaScript', () => {
    expect(() => new Function(sw)).not.toThrow();
  });
});
