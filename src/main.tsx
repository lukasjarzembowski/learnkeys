import { render } from 'preact';
import { App } from './ui/app';
import { initStore } from './ui/store';
import './ui/style.css';

const root = document.getElementById('app')!;
initStore()
  .then(() => render(<App />, root))
  .catch((e) => {
    root.textContent = `Could not load your progress: ${String(e)}`;
  });
