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
