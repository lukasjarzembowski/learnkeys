/**
 * Remote storage in a PRIVATE GitHub repository, through GitHub's "contents" API
 * (https://docs.github.com/en/rest/repos/contents).
 *
 * The app reads and writes one file, e.g. `progress.json`, in a repo such as
 * `yourname/learnkeys-progress`. Every write is a small commit in that repo,
 * which also gives you a full history of your progress for free.
 *
 * The token is sent only to api.github.com, in the Authorization header.
 * It is never logged and never put into error messages.
 */

export interface RemoteFile {
  json: string;
  /** GitHub's version ID of the file ("sha"). Needed to update it safely. */
  version: string;
}

/** Someone else (another device) changed the file since we read it. */
export class ConflictError extends Error {}

export interface RemoteStore {
  read(): Promise<RemoteFile | null>;
  /** Write the file. `version` = the version we read, or null to create it. Throws ConflictError if it changed. */
  write(json: string, version: string | null): Promise<void>;
}

export interface GitHubConfig {
  token: string;
  /** "owner/name" of the private repository. */
  repo: string;
  path: string;
}

const API = 'https://api.github.com';

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function fromBase64(b64: string): string {
  const bin = atob(b64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** A readable message for a failed request, without any secret in it. */
function explainStatus(status: number): string {
  if (status === 401) return 'GitHub rejected the token (401). It may be mistyped or expired: create a new one and paste it in Settings.';
  if (status === 403) return 'The token is not allowed to do this (403). Check it has "Contents: Read and write" for this repository.';
  if (status === 404) return 'Repository not found (404). Check the name (owner/name) and that the token includes this repository.';
  return `GitHub answered with an error (${status}). Try again later.`;
}

export class GitHubStore implements RemoteStore {
  constructor(private cfg: GitHubConfig, private fetchFn: typeof fetch = fetch.bind(globalThis)) {}

  private url(): string {
    const [owner, name] = this.cfg.repo.split('/').map((s) => encodeURIComponent(s.trim()));
    const path = this.cfg.path.split('/').map(encodeURIComponent).join('/');
    return `${API}/repos/${owner}/${name}/contents/${path}`;
  }

  private headers(accept = 'application/vnd.github+json'): HeadersInit {
    return {
      Authorization: `Bearer ${this.cfg.token}`,
      Accept: accept,
      'X-GitHub-Api-Version': '2022-11-28',
    };
  }

  async read(): Promise<RemoteFile | null> {
    const res = await this.fetchFn(this.url(), { headers: this.headers(), cache: 'no-store' });
    if (res.status === 404) {
      // Either the file does not exist yet (fine) or the repository is not reachable (error).
      const repoRes = await this.fetchFn(`${API}/repos/${this.cfg.repo.trim()}`, { headers: this.headers(), cache: 'no-store' });
      if (repoRes.ok) return null;
      throw new Error(explainStatus(repoRes.status));
    }
    if (!res.ok) throw new Error(explainStatus(res.status));
    const meta = (await res.json()) as { sha: string; content?: string; encoding?: string };
    if (meta.content && meta.encoding === 'base64') return { json: fromBase64(meta.content), version: meta.sha };
    // Files over 1 MB come without content: fetch the raw file.
    const raw = await this.fetchFn(this.url(), { headers: this.headers('application/vnd.github.raw+json'), cache: 'no-store' });
    if (!raw.ok) throw new Error(explainStatus(raw.status));
    return { json: await raw.text(), version: meta.sha };
  }

  async write(json: string, version: string | null): Promise<void> {
    const body: Record<string, string> = {
      message: `Key Trainer progress ${new Date().toISOString()}`,
      content: toBase64(json),
    };
    if (version) body.sha = version;
    const res = await this.fetchFn(this.url(), { method: 'PUT', headers: this.headers(), body: JSON.stringify(body) });
    if (res.status === 409 || (res.status === 422 && version === null)) throw new ConflictError('changed on another device');
    if (!res.ok) throw new Error(explainStatus(res.status));
  }
}

export const _internal = { toBase64, fromBase64 };
