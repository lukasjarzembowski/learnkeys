import { render } from 'preact';
import { App } from './ui/app';
import { initStore } from './ui/store';
import { initSync } from './ui/syncstore';
import './ui/style.css';

const root = document.getElementById('app')!;
initStore()
  .then(() => {
    render(<App />, root);
    void initSync();
  })
  .catch((e) => {
    root.textContent = `Could not load your progress: ${String(e)}`;
  });

// Offline support: register the service worker (only in the built app, not while developing).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Offline mode unavailable:', e));
  });
}
