/**
 * Sync settings and status for THIS device. Stored separately from the progress,
 * so the token is never uploaded, exported or committed anywhere.
 */
import { useEffect, useState } from 'preact/hooks';
import { mergeStates } from '../sync/merge';
import { GitHubStore } from '../sync/github';
import { IndexedDbBackend, type StorageBackend } from '../sync/storage';
import { syncWith } from '../sync/sync';
import { getState, setState } from './store';

export interface SyncConfig {
  token: string;
  repo: string;
  path: string;
  lastSyncAt: string | null;
  lastError: string | null;
  /** True when local changes have not been uploaded yet (e.g. offline). */
  pending: boolean;
}

const EMPTY: SyncConfig = { token: '', repo: '', path: 'progress.json', lastSyncAt: null, lastError: null, pending: false };

let config: SyncConfig = { ...EMPTY };
let running = false;
const backend: StorageBackend = new IndexedDbBackend('sync-config');
const listeners = new Set<() => void>();

function notify() {
  for (const l of listeners) l();
}

async function saveConfig(next: SyncConfig) {
  config = next;
  notify();
  await backend.save(JSON.stringify(config));
}

export async function initSync(): Promise<void> {
  try {
    const json = await backend.load();
    if (json) config = { ...EMPTY, ...JSON.parse(json) };
  } catch {
    config = { ...EMPTY };
  }
  addEventListener('online', () => void syncNow());
  notify();
  void syncNow(); // sync when the app opens
}

export function isConfigured(c: SyncConfig = config): boolean {
  return !!c.token && /^[^/\s]+\/[^/\s]+$/.test(c.repo.trim()) && !!c.path;
}

export async function updateSyncSettings(patch: Partial<Pick<SyncConfig, 'token' | 'repo' | 'path'>>) {
  await saveConfig({ ...config, ...patch, lastError: null });
}

/** Mark that there are local changes to upload (called after each answer). */
export function markPending() {
  if (!config.pending) void saveConfig({ ...config, pending: true });
}

export async function syncNow(): Promise<void> {
  if (running || !isConfigured()) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    await saveConfig({ ...config, lastError: 'Offline: will sync when the connection is back.' });
    return;
  }
  running = true;
  notify();
  try {
    const store = new GitHubStore({ token: config.token, repo: config.repo.trim(), path: config.path.trim() });
    const result = await syncWith(store, getState());
    // Answers given while syncing are kept: merge them into the result.
    await setState(mergeStates(getState(), result.state));
    await saveConfig({ ...config, lastSyncAt: new Date().toISOString(), lastError: null, pending: false });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    const offline = e instanceof TypeError; // fetch() throws TypeError when there is no connection
    await saveConfig({ ...config, lastError: offline ? 'Could not reach GitHub (offline?). Will try again later.' : msg });
  } finally {
    running = false;
    notify();
  }
}

export function useSync(): SyncConfig & { running: boolean } {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return { ...config, running };
}
