/**
 * A tiny "store": holds the progress state in memory, saves it to the device on
 * every change, and tells the screens to redraw.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { generateCards } from '../cards/generate';
import type { CardDef } from '../cards/types';
import type { ProgressState } from '../srs/state';
import { IndexedDbBackend, type StorageBackend, loadState, saveState } from '../sync/storage';

let current: ProgressState | null = null;
let saveError: string | null = null;
const listeners = new Set<() => void>();
let backend: StorageBackend = new IndexedDbBackend();

export function setBackend(b: StorageBackend) {
  backend = b;
}

export async function initStore(): Promise<void> {
  current = await loadState(backend);
  // Ask the browser not to clear our data when space is low (best effort).
  void navigator.storage?.persist?.();
  notify();
}

function notify() {
  for (const l of listeners) l();
}

export function getState(): ProgressState {
  if (!current) throw new Error('Store not loaded');
  return current;
}

/** Replace the state and save it immediately. */
export async function setState(next: ProgressState): Promise<void> {
  current = next;
  notify();
  try {
    await saveState(backend, next);
    saveError = null;
  } catch (e) {
    saveError = `Could not save on this device: ${String(e)}`;
  }
  notify();
}

export function getSaveError(): string | null {
  return saveError;
}

export function useProgress(): ProgressState {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return getState();
}

export function useCards(state: ProgressState): CardDef[] {
  const { longNames, askChordRoot } = state.settings;
  return useMemo(() => generateCards({ longNames, askChordRoot }), [longNames, askChordRoot]);
}
