/**
 * Settings → Sync & backup: GitHub private-repo sync, and manual export/import.
 */
import { useState } from 'preact/hooks';
import { mergeStates } from '../sync/merge';
import { migrate } from '../sync/storage';
import { getState, setState } from './store';
import { SyncLine } from './session';
import { isConfigured, markPending, syncNow, updateSyncSettings, useSync } from './syncstore';

export function SyncSettings() {
  const sync = useSync();
  const [repo, setRepo] = useState(sync.repo);
  const [token, setToken] = useState('');
  const [importMsg, setImportMsg] = useState<string | null>(null);

  async function save() {
    await updateSyncSettings({ repo: repo.trim(), ...(token.trim() ? { token: token.trim() } : {}) });
    setToken('');
    await syncNow();
  }

  function exportFile() {
    const { deviceId: _d, ...shared } = getState();
    const blob = new Blob([JSON.stringify(shared, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `key-trainer-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function importFile(file: File) {
    try {
      const imported = migrate({ ...JSON.parse(await file.text()), deviceId: getState().deviceId });
      await setState(mergeStates(getState(), imported));
      markPending();
      setImportMsg(`Imported and merged ${imported.reviews.length} answers from ${file.name}.`);
    } catch (e) {
      setImportMsg(`Could not import: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return (
    <section>
      <h3>Sync between devices</h3>
      <p class="muted">
        Your progress is kept in a private GitHub repository. The token stays on this device only: it is never uploaded,
        exported or shown again.
      </p>
      <label class="setting">
        <span>Repository (owner/name)</span>
        <input type="text" placeholder="yourname/learnkeys-progress" value={repo} onInput={(e) => setRepo((e.target as HTMLInputElement).value)} autocomplete="off" />
      </label>
      <label class="setting">
        <span>Access token {sync.token ? '(saved; paste a new one to replace it)' : ''}</span>
        <input
          type="password"
          placeholder={sync.token ? '••••••••' : 'github_pat_…'}
          value={token}
          onInput={(e) => setToken((e.target as HTMLInputElement).value)}
          autocomplete="off"
        />
      </label>
      <div class="row">
        <button type="button" class="primary" onClick={() => void save()}>
          Save
        </button>
        <button type="button" disabled={!isConfigured(sync) || sync.running} onClick={() => void syncNow()}>
          Sync now
        </button>
        {sync.token && (
          <button type="button" onClick={() => void updateSyncSettings({ token: '' })}>
            Remove token
          </button>
        )}
      </div>
      <SyncLine sync={sync} />
      {sync.pending && sync.token && <p class="muted">Some answers are not uploaded yet.</p>}

      <details class="guide">
        <summary>How to set up sync (step by step)</summary>
        <ol>
          <li>
            On github.com, create a new repository named <b>learnkeys-progress</b> and choose <b>Private</b>. Leave it empty.
          </li>
          <li>
            Click your profile picture → <b>Settings</b> → <b>Developer settings</b> (at the bottom of the left menu) →{' '}
            <b>Personal access tokens</b> → <b>Fine-grained tokens</b> → <b>Generate new token</b>.
          </li>
          <li>
            <b>Token name</b>: e.g. “Key Trainer – phone”. <b>Expiration</b>: pick a date, e.g. 90 days (you can make a new
            token when it expires).
          </li>
          <li>
            <b>Repository access</b>: choose <b>Only select repositories</b> and select <b>learnkeys-progress</b>. Nothing
            else.
          </li>
          <li>
            <b>Permissions</b> → <b>Repository permissions</b> → <b>Contents</b>: <b>Read and write</b>. Leave everything
            else on “No access”. (GitHub adds “Metadata: Read-only” by itself; that is required and harmless.)
          </li>
          <li>
            Click <b>Generate token</b>, copy it (it starts with <code>github_pat_</code>), and paste it above together with{' '}
            <code>yourname/learnkeys-progress</code>. Press Save.
          </li>
          <li>
            On your other device, open the app and paste a token there too. Best: repeat steps 2–6 to make a separate
            token for each device, so you can switch one device off without touching the other.
          </li>
        </ol>
      </details>

      <h3>Backup</h3>
      <p class="muted">Download your progress as a file, or load a file (it is merged with what is on this device).</p>
      <div class="row">
        <button type="button" onClick={exportFile}>
          Export progress
        </button>
        <label class="button">
          Import progress
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = (e.target as HTMLInputElement).files?.[0];
              if (f) void importFile(f);
            }}
          />
        </label>
      </div>
      {importMsg && <p>{importMsg}</p>}
    </section>
  );
}
