/**
 * Sync: merging two devices, the sync loop with conflicts, and the GitHub client.
 */
import { describe, expect, it } from 'vitest';
import { generateCards } from '../src/cards/generate';
import { recordAnswer } from '../src/srs/session';
import { type ProgressState, emptyState } from '../src/srs/state';
import { ConflictError, GitHubStore, type RemoteFile, type RemoteStore, _internal } from '../src/sync/github';
import { mergeStates, sharedPart } from '../src/sync/merge';
import { syncWith } from '../src/sync/sync';

const cards = generateCards();
const T0 = new Date('2026-12-01T09:00:00Z');
const at = (min: number) => new Date(T0.getTime() + min * 60_000);

function answer(s: ProgressState, i: number, min: number, ok = true): ProgressState {
  return recordAnswer(s, cards[i], ok, 1000, ok ? 'good' : 'again', at(min)).state;
}

/** In-memory stand-in for the GitHub repo. */
class FakeRemote implements RemoteStore {
  file: RemoteFile | null = null;
  writes = 0;
  beforeWrite: (() => void) | null = null;
  async read() {
    return this.file ? { ...this.file } : null;
  }
  async write(json: string, version: string | null) {
    this.beforeWrite?.();
    this.beforeWrite = null;
    if ((this.file?.version ?? null) !== version) throw new ConflictError('changed');
    this.writes++;
    this.file = { json, version: `v${this.writes}` };
  }
}

describe('merging two devices', () => {
  it('keeps the card state with the newer last review', () => {
    let a = emptyState('A');
    let b = emptyState('B');
    a = answer(a, 0, 0, true);
    b = answer(b, 0, 5, false); // later, on the other device
    const m = mergeStates(a, b);
    expect(m.cards[cards[0].id]).toEqual(b.cards[cards[0].id]);
    expect(mergeStates(b, a).cards[cards[0].id]).toEqual(b.cards[cards[0].id]);
  });
  it('combines the review logs by ID, without duplicates, in time order', () => {
    let a = answer(answer(emptyState('A'), 0, 0), 1, 2);
    let b = answer(emptyState('B'), 2, 1);
    const m1 = mergeStates(a, b);
    expect(m1.reviews.map((r) => r.cardId)).toEqual([cards[0].id, cards[2].id, cards[1].id]);
    a = m1;
    b = mergeStates(b, a);
    expect(mergeStates(a, b).reviews.length).toBe(3); // merging again adds nothing
  });
  it('takes the most recently changed settings', () => {
    const a = emptyState('A');
    const b = emptyState('B');
    a.settings = { ...a.settings, sessionMinutes: 15, updatedAt: '2026-12-01T10:00:00Z' };
    b.settings = { ...b.settings, sessionMinutes: 20, updatedAt: '2026-12-02T10:00:00Z' };
    expect(mergeStates(a, b).settings.sessionMinutes).toBe(20);
    expect(mergeStates(b, a).settings.sessionMinutes).toBe(20);
  });
  it('combines seen lessons and keeps this device ID', () => {
    const a = { ...emptyState('A'), lessonsSeen: ['C', 'G'] };
    const b = { ...emptyState('B'), lessonsSeen: ['C', 'F'] };
    const m = mergeStates(a, b);
    expect(m.lessonsSeen.sort()).toEqual(['C', 'F', 'G']);
    expect(m.deviceId).toBe('A');
  });
  it('gives the same shared result in both directions', () => {
    const a = answer(answer(emptyState('A'), 0, 0), 3, 4);
    const b = answer(answer(emptyState('B'), 0, 2, false), 5, 3);
    expect(sharedPart(mergeStates(a, b))).toEqual(sharedPart(mergeStates(b, a)));
  });
});

describe('sync loop', () => {
  it('first sync creates the file; nothing is uploaded when nothing changed', async () => {
    const remote = new FakeRemote();
    const a = answer(emptyState('A'), 0, 0);
    const r1 = await syncWith(remote, a);
    expect(r1.uploaded).toBe(true);
    const r2 = await syncWith(remote, r1.state);
    expect(r2.uploaded).toBe(false);
    expect(remote.writes).toBe(1);
  });
  it('two devices, one offline for a while, end up with all answers', async () => {
    const remote = new FakeRemote();
    let a = answer(answer(answer(emptyState('A'), 0, 0), 1, 1), 2, 2);
    a = (await syncWith(remote, a)).state;
    let b = answer(answer(emptyState('B'), 3, 3), 4, 4); // answered offline
    b = (await syncWith(remote, b)).state;
    a = (await syncWith(remote, a)).state;
    expect(a.reviews.length).toBe(5);
    expect(sharedPart(a)).toEqual(sharedPart(b));
  });
  it('retries when another device wrote in between', async () => {
    const remote = new FakeRemote();
    await syncWith(remote, answer(emptyState('A'), 0, 0));
    const b = answer(emptyState('B'), 1, 1);
    remote.beforeWrite = () => {
      // Device C sneaks in a write.
      const c = answer(emptyState('C'), 2, 2);
      const merged = mergeStates(c, JSON.parse(remote.file!.json));
      remote.file = { json: JSON.stringify(sharedPart(merged)), version: 'other' };
    };
    const r = await syncWith(remote, b);
    expect(r.state.reviews.map((x) => x.cardId).sort()).toEqual([cards[0].id, cards[1].id, cards[2].id].sort());
  });
  it('the uploaded file contains no device ID and no token', async () => {
    const remote = new FakeRemote();
    await syncWith(remote, answer(emptyState('device-xyz'), 0, 0));
    const uploaded = JSON.parse(remote.file!.json);
    expect(uploaded.deviceId).toBeUndefined();
    expect(remote.file!.json).not.toMatch(/token|github_pat/i);
  });
  it('refuses a remote file written by a newer app version', async () => {
    const remote = new FakeRemote();
    remote.file = { json: JSON.stringify({ ...sharedPart(emptyState('x')), schemaVersion: 99 }), version: 'v0' };
    await expect(syncWith(remote, emptyState('A'))).rejects.toThrow(/newer version/);
  });
});

describe('GitHub client', () => {
  const cfg = { token: 'github_pat_SECRET123', repo: 'me/learnkeys-progress', path: 'progress.json' };
  type Call = { url: string; init?: RequestInit };

  function fakeFetch(responses: Response[], calls: Call[]): typeof fetch {
    return (async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return responses.shift()!;
    }) as unknown as typeof fetch;
  }
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

  it('base64 round-trips music symbols', () => {
    const text = '{"x":"F♯ B♭ C𝄪"}';
    expect(_internal.fromBase64(_internal.toBase64(text))).toBe(text);
  });
  it('reads the file and its version', async () => {
    const calls: Call[] = [];
    const store = new GitHubStore(cfg, fakeFetch([json(200, { sha: 'abc', content: _internal.toBase64('{"a":1}'), encoding: 'base64' })], calls));
    expect(await store.read()).toEqual({ json: '{"a":1}', version: 'abc' });
    expect(calls[0].url).toBe('https://api.github.com/repos/me/learnkeys-progress/contents/progress.json');
    expect((calls[0].init!.headers as Record<string, string>).Authorization).toBe('Bearer github_pat_SECRET123');
  });
  it('a missing file in a reachable repo means "no progress yet"', async () => {
    const store = new GitHubStore(cfg, fakeFetch([json(404, {}), json(200, {})], []));
    expect(await store.read()).toBeNull();
  });
  it('a missing repo is an error that explains what to check', async () => {
    const store = new GitHubStore(cfg, fakeFetch([json(404, {}), json(404, {})], []));
    await expect(store.read()).rejects.toThrow(/Repository not found/);
  });
  it('writes with the version, and reports a conflict', async () => {
    const calls: Call[] = [];
    const store = new GitHubStore(cfg, fakeFetch([json(200, {}), json(409, {})], calls));
    await store.write('{"b":2}', 'abc');
    const body = JSON.parse(calls[0].init!.body as string);
    expect(body.sha).toBe('abc');
    expect(_internal.fromBase64(body.content)).toBe('{"b":2}');
    await expect(store.write('{}', 'old')).rejects.toBeInstanceOf(ConflictError);
  });
  it('error messages never contain the token', async () => {
    for (const status of [401, 403, 500]) {
      const store = new GitHubStore(cfg, fakeFetch([json(status, { message: 'nope' })], []));
      const err = await store.read().catch((e: Error) => e);
      expect(String((err as Error).message)).not.toContain('SECRET');
    }
  });
});
