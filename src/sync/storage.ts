/**
 * Saving progress on the device.
 *
 * The browser's IndexedDB (a small database built into every browser) holds one
 * record: the whole progress state as JSON. It is written after every answer.
 * The storage "backend" is swappable so tests can use memory instead.
 */
import { DEFAULT_SETTINGS } from '../srs/settings';
import { type ProgressState, SCHEMA_VERSION, emptyState } from '../srs/state';

export interface StorageBackend {
  load(): Promise<string | null>;
  save(json: string): Promise<void>;
}

export class MemoryBackend implements StorageBackend {
  value: string | null = null;
  async load() {
    return this.value;
  }
  async save(json: string) {
    this.value = json;
  }
}

const DB_NAME = 'key-trainer';
const STORE = 'kv';

export class IndexedDbBackend implements StorageBackend {
  private db: Promise<IDBDatabase> | null = null;

  /** `record` = name of the saved value: "progress" (synced) or "sync-config" (this device only). */
  constructor(private record = 'progress') {}

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.db;
  }

  async load(): Promise<string | null> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(this.record);
      req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  async save(json: string): Promise<void> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(json, this.record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

// ---------- Schema versions and migration ----------

/**
 * Migrations: MIGRATIONS[n] turns a version-n state into version n+1.
 * When the saved format changes, bump SCHEMA_VERSION and add a function here.
 */
const MIGRATIONS: Record<number, (old: Record<string, unknown>) => Record<string, unknown>> = {
  // Example for the future:
  // 1: (s) => ({ ...s, schemaVersion: 2, newField: [] }),
};

export function migrate(raw: unknown): ProgressState {
  if (!raw || typeof raw !== 'object') throw new Error('Progress file is not an object');
  let s = raw as Record<string, unknown>;
  let v = typeof s.schemaVersion === 'number' ? s.schemaVersion : 0;
  if (v > SCHEMA_VERSION) throw new Error(`Progress was saved by a newer version of the app (schema ${v}). Please update the app.`);
  if (v === 0) {
    // Version 0 = no schemaVersion field: start from defaults and keep whatever fields exist.
    s = { ...emptyState(), ...s, schemaVersion: 1 };
    v = 1;
  }
  while (v < SCHEMA_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) throw new Error(`No migration from schema ${v}`);
    s = step(s);
    v = s.schemaVersion as number;
  }
  const state = s as unknown as ProgressState;
  // Fill in settings added in later app versions.
  return { ...state, settings: { ...DEFAULT_SETTINGS, ...state.settings } };
}

export async function loadState(backend: StorageBackend): Promise<ProgressState> {
  const json = await backend.load();
  if (!json) return emptyState();
  return migrate(JSON.parse(json));
}

export async function saveState(backend: StorageBackend, state: ProgressState): Promise<void> {
  await backend.save(JSON.stringify(state));
}
