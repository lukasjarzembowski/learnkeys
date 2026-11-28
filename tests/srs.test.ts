/**
 * Scheduling, sessions, unlocking and saving.
 */
import { describe, expect, it } from 'vitest';
import { generateCards } from '../src/cards/generate';
import type { CardDef } from '../src/cards/types';
import { autoRating } from '../src/srs/rating';
import {
  dueToday,
  newCardsToday,
  overrideRating,
  pendingLesson,
  pickNext,
  recordAnswer,
  unlockedTonics,
} from '../src/srs/session';
import { DEFAULT_SETTINGS } from '../src/srs/settings';
import { type ProgressState, State, emptyState } from '../src/srs/state';
import { MemoryBackend, loadState, migrate, saveState } from '../src/sync/storage';
import { toAscii } from '../src/theory';

const cards = generateCards();
const T0 = new Date('2026-12-01T09:00:00');
const minutes = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);

/** Answer every card of a key, `correct` of them right. */
function answerKey(state: ProgressState, tonic: string, correctShare: number, now: Date): ProgressState {
  const own = cards.filter((c) => toAscii(c.keyTonic) === tonic && c.feature === 'core');
  own.forEach((c, i) => {
    const ok = i < Math.round(own.length * correctShare);
    state = recordAnswer(state, c, ok, 1000, ok ? 'good' : 'again', now).state;
  });
  return state;
}

describe('automatic rating', () => {
  const s = DEFAULT_SETTINGS;
  it('one note: Easy ≤ 2 s, Good ≤ 5 s, else Hard; wrong = Again', () => {
    expect(autoRating(true, 1500, 1, s)).toBe('easy');
    expect(autoRating(true, 2000, 1, s)).toBe('easy');
    expect(autoRating(true, 4000, 1, s)).toBe('good');
    expect(autoRating(true, 6000, 1, s)).toBe('hard');
    expect(autoRating(false, 500, 1, s)).toBe('again');
  });
  it('limits scale with the number of notes', () => {
    expect(autoRating(true, 13_000, 7, s)).toBe('easy');
    expect(autoRating(true, 30_000, 7, s)).toBe('good');
    expect(autoRating(true, 36_000, 7, s)).toBe('hard');
  });
  it('limits are editable', () => {
    expect(autoRating(true, 2500, 1, { easySecondsPerTap: 3, goodSecondsPerTap: 4 })).toBe('easy');
  });
});

describe('FSRS scheduling', () => {
  it('a wrong answer comes back within minutes, a right one later', () => {
    const c = cards[0];
    const wrong = recordAnswer(emptyState('t'), c, false, 1000, 'again', T0).state.cards[c.id];
    const right = recordAnswer(emptyState('t'), c, true, 1000, 'easy', T0).state.cards[c.id];
    expect(new Date(wrong.due).getTime() - T0.getTime()).toBeLessThanOrEqual(10 * 60_000);
    expect(new Date(right.due).getTime() - T0.getTime()).toBeGreaterThan(24 * 3600_000);
  });
  it('the review log only grows, with unique IDs', () => {
    let s = emptyState('dev1');
    for (const c of cards.slice(0, 5)) s = recordAnswer(s, c, true, 1000, 'good', T0).state;
    expect(s.reviews.length).toBe(5);
    expect(new Set(s.reviews.map((r) => r.id)).size).toBe(5);
    expect(s.reviews.every((r) => r.id.startsWith('dev1-'))).toBe(true);
  });
  it('overriding the rating reschedules from the state before the answer', () => {
    const c = cards[0];
    const rec = recordAnswer(emptyState('t'), c, true, 9000, 'hard', T0);
    const fixed = overrideRating(rec.state, rec.entry, rec.previous, 'easy');
    const direct = recordAnswer(emptyState('t'), c, true, 9000, 'easy', T0).state;
    expect(fixed.cards[c.id]).toEqual(direct.cards[c.id]);
    expect(fixed.reviews[0]).toMatchObject({ autoRating: 'hard', rating: 'easy' });
    expect(fixed.reviews.length).toBe(1);
  });
});

describe('unlocking keys', () => {
  it('starts with C only, and shows its lesson first', () => {
    const s = emptyState('t');
    expect(unlockedTonics(s, cards, s.settings).map(toAscii)).toEqual(['C']);
    expect(pendingLesson(s, cards) && toAscii(pendingLesson(s, cards)!)).toBe('C');
  });
  it('opens G once every C card was seen with ≥ 80% recent accuracy', () => {
    let s = emptyState('t');
    s = answerKey(s, 'C', 1, T0);
    expect(unlockedTonics(s, cards, s.settings).map(toAscii)).toEqual(['C', 'G']);
  });
  it('stays closed below the accuracy setting', () => {
    let s = emptyState('t');
    // Recent window = last 20 answers; answer so that the last 20 are mostly wrong.
    const own = cards.filter((c) => toAscii(c.keyTonic) === 'C' && c.feature === 'core');
    own.forEach((c, i) => {
      const ok = i < own.length - 10;
      s = recordAnswer(s, c, ok, 1000, ok ? 'good' : 'again', minutes(T0, i)).state;
    });
    expect(unlockedTonics(s, cards, s.settings).map(toAscii)).toEqual(['C']);
    const easier = { ...s.settings, unlockAccuracy: 0.5 };
    expect(unlockedTonics(s, cards, easier).map(toAscii)).toEqual(['C', 'G']);
  });
  it('stays closed until every card of the key was seen', () => {
    let s = emptyState('t');
    const own = cards.filter((c) => toAscii(c.keyTonic) === 'C' && c.feature === 'core');
    for (const c of own.slice(1)) s = recordAnswer(s, c, true, 1000, 'good', T0).state;
    expect(unlockedTonics(s, cards, s.settings).map(toAscii)).toEqual(['C']);
  });
});

describe('choosing the next card', () => {
  const lessonDone = (s: ProgressState) => ({ ...s, lessonsSeen: ['C'] });

  it('introduces at most N new cards per day', () => {
    let s = lessonDone(emptyState('t'));
    s = { ...s, settings: { ...s.settings, newCardsPerDay: 3 } };
    let last: CardDef | null = null;
    const seen: string[] = [];
    for (let i = 0; i < 10; i++) {
      const c: CardDef | null = pickNext(s, cards, T0, last, () => 0);
      if (!c) break;
      seen.push(c.id);
      s = recordAnswer(s, c, true, 1000, 'easy', T0).state;
      last = c;
    }
    expect(seen.length).toBe(3);
    expect(newCardsToday(s, T0)).toBe(3);
  });
  it('shows due reviews before new cards', () => {
    let s = lessonDone(emptyState('t'));
    const first = cards[0];
    s = recordAnswer(s, first, false, 1000, 'again', T0).state;
    const later = minutes(T0, 30);
    expect(pickNext(s, cards, later, null)?.id).toBe(first.id);
  });
  it('mixes question types: never the same type twice in a row when another is due', () => {
    let s = lessonDone(emptyState('t'));
    s = { ...s, settings: { ...s.settings, newCardsPerDay: 100 } };
    let last: CardDef | null = null;
    const kinds: string[] = [];
    for (let i = 0; i < 25; i++) {
      const c: CardDef = pickNext(s, cards, T0, last, () => 0.5)!;
      kinds.push(c.kind);
      s = recordAnswer(s, c, true, 1000, 'easy', T0).state;
      last = c;
    }
    for (let i = 1; i < kinds.length; i++) expect(kinds[i]).not.toBe(kinds[i - 1]);
  });
  it('never shows seventh-chord or minor cards while their switches are off', () => {
    let s = lessonDone(emptyState('t'));
    s = { ...s, settings: { ...s.settings, newCardsPerDay: 1000 } };
    const picked = new Set<string>();
    let last: CardDef | null = null;
    for (let i = 0; i < 200; i++) {
      const c: CardDef | null = pickNext(s, cards, T0, last);
      if (!c) break;
      picked.add(c.feature);
      s = recordAnswer(s, c, true, 1000, 'easy', T0).state;
      last = c;
    }
    expect([...picked]).toEqual(['core']);
    const on = { ...s, settings: { ...s.settings, enableSevenths: true, enableMinor: true } };
    const next = pickNext(on, cards, T0, null);
    expect(next && next.feature).not.toBe('core');
  });
  it('counts cards due today', () => {
    let s = lessonDone(emptyState('t'));
    s = recordAnswer(s, cards[0], false, 1000, 'again', T0).state;
    expect(dueToday(s, cards, T0).map((c) => c.id)).toEqual([cards[0].id]);
    expect(s.cards[cards[0].id].state).not.toBe(State.New);
  });
});

describe('saving on the device', () => {
  it('saves and loads the same state', async () => {
    const b = new MemoryBackend();
    let s = emptyState('t');
    s = recordAnswer(s, cards[0], true, 1234, 'easy', T0).state;
    await saveState(b, s);
    expect(await loadState(b)).toEqual(s);
  });
  it('starts empty when nothing is saved', async () => {
    const s = await loadState(new MemoryBackend());
    expect(s.reviews).toEqual([]);
    expect(s.settings.sessionMinutes).toBe(12);
    expect(s.settings.newCardsPerDay).toBe(10);
    expect(s.settings.enableSevenths).toBe(false);
    expect(s.settings.enableMinor).toBe(false);
  });
  it('migrates a file without a schema version', () => {
    const s = migrate({ cards: {}, reviews: [] });
    expect(s.schemaVersion).toBe(1);
    expect(s.settings.goodSecondsPerTap).toBe(5);
  });
  it('fills in settings that were added later', () => {
    const s = migrate({ ...emptyState('t'), settings: { sessionMinutes: 20 } });
    expect(s.settings.sessionMinutes).toBe(20);
    expect(s.settings.unlockWindow).toBe(20);
  });
  it('refuses a file from a newer app version', () => {
    expect(() => migrate({ ...emptyState('t'), schemaVersion: 99 })).toThrow(/newer version/);
  });
});
