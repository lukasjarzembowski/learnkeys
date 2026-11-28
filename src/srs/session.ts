/**
 * Daily session logic: which cards are unlocked, which are due, and what comes next.
 *
 * Order in a session: lesson for a newly unlocked key (if any) → due reviews,
 * interleaved → new cards → stop at the time limit or when nothing is left.
 */
import type { CardDef } from '../cards/types';
import { INTRODUCTION_ORDER, sameNote, toAscii, type Note } from '../theory';
import type { RatingName } from './rating';
import type { Settings } from './settings';
import { type ProgressState, type ReviewEntry, type StoredCard, State, isDue, randomId, scheduleCard } from './state';

export function featureEnabled(card: CardDef, s: Settings): boolean {
  if (card.feature === 'sevenths') return s.enableSevenths;
  if (card.feature === 'minor') return s.enableMinor;
  return true;
}

export function enabledCards(all: readonly CardDef[], s: Settings): CardDef[] {
  return all.filter((c) => featureEnabled(c, s));
}

/** Accuracy (0–1) over the latest `window` answers on these cards. null if never answered. */
export function recentAccuracy(state: ProgressState, cardIds: ReadonlySet<string>, window: number): number | null {
  const latest = state.reviews.filter((r) => cardIds.has(r.cardId)).sort((a, b) => a.at.localeCompare(b.at)).slice(-window);
  if (latest.length === 0) return null;
  return latest.filter((r) => r.correct).length / latest.length;
}

/**
 * Keys that are unlocked, in introduction order. The first key (C) is always open.
 * The next key opens when every enabled card of the previous key has been seen
 * and the recent accuracy on them is at least the setting (default 80%).
 */
export function unlockedTonics(state: ProgressState, all: readonly CardDef[], s: Settings): Note[] {
  const cards = enabledCards(all, s);
  const out: Note[] = [];
  for (const tonic of INTRODUCTION_ORDER) {
    out.push(tonic);
    const own = cards.filter((c) => sameNote(c.keyTonic, tonic));
    const allSeen = own.every((c) => state.cards[c.id]);
    const acc = recentAccuracy(state, new Set(own.map((c) => c.id)), s.unlockWindow);
    if (!allSeen || acc === null || acc < s.unlockAccuracy) break;
  }
  return out;
}

export function isUnlocked(card: CardDef, unlocked: readonly Note[]): boolean {
  return unlocked.some((t) => sameNote(t, card.keyTonic));
}

export function localDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Number of cards answered for the first time today. */
export function newCardsToday(state: ProgressState, now: Date): number {
  const today = localDay(now);
  const first = new Map<string, string>();
  for (const r of state.reviews) {
    const prev = first.get(r.cardId);
    if (!prev || r.at < prev) first.set(r.cardId, r.at);
  }
  return [...first.values()].filter((at) => localDay(new Date(at)) === today).length;
}

export function endOfDay(now: Date): Date {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d;
}

/** Cards whose review is due by the end of today (only enabled, unlocked, already-seen cards). */
export function dueToday(state: ProgressState, all: readonly CardDef[], now: Date): CardDef[] {
  const unlocked = unlockedTonics(state, all, state.settings);
  const eod = endOfDay(now);
  return enabledCards(all, state.settings).filter((c) => isUnlocked(c, unlocked) && isDue(state.cards[c.id], eod));
}

/** Tonic of a newly unlocked key whose lesson has not been shown yet. */
export function pendingLesson(state: ProgressState, all: readonly CardDef[]): Note | null {
  const unlocked = unlockedTonics(state, all, state.settings);
  return unlocked.find((t) => !state.lessonsSeen.includes(toAscii(t))) ?? null;
}

/** Learning cards due within this many minutes may be shown early, so they finish in this session. */
const LEARNING_LOOKAHEAD_MS = 10 * 60 * 1000;

/**
 * Choose the next card, or null when the session is done.
 * Interleaving: avoid the same question type and the same key twice in a row when possible.
 */
export function pickNext(
  state: ProgressState,
  all: readonly CardDef[],
  now: Date,
  last: CardDef | null,
  rng: () => number = Math.random,
): CardDef | null {
  const s = state.settings;
  const unlocked = unlockedTonics(state, all, s);
  const available = enabledCards(all, s).filter((c) => isUnlocked(c, unlocked) && c.id !== last?.id);

  const dueTime = (c: CardDef) => new Date(state.cards[c.id]!.due).getTime();
  const due = available.filter((c) => isDue(state.cards[c.id], now)).sort((a, b) => dueTime(a) - dueTime(b));
  if (due.length) return mixPick(due.slice(0, 8), last, rng);

  if (newCardsToday(state, now) < s.newCardsPerDay) {
    const fresh = available.filter((c) => !state.cards[c.id]);
    if (fresh.length) return mixPick(fresh.slice(0, 4), last, null);
  }

  const soon = available
    .filter((c) => {
      const st = state.cards[c.id];
      return st && st.state !== State.Review && dueTime(c) <= now.getTime() + LEARNING_LOOKAHEAD_MS;
    })
    .sort((a, b) => dueTime(a) - dueTime(b));
  if (soon.length) return mixPick(soon.slice(0, 4), last, null);
  return null;
}

/** Prefer a card of a different type and key than the last one. With rng, pick randomly among the best. */
function mixPick(candidates: CardDef[], last: CardDef | null, rng: (() => number) | null): CardDef {
  const score = (c: CardDef) =>
    (last && c.kind === last.kind ? 2 : 0) + (last && sameNote(c.keyTonic, last.keyTonic) ? 1 : 0);
  const best = Math.min(...candidates.map(score));
  const pool = candidates.filter((c) => score(c) === best);
  return rng ? pool[Math.floor(rng() * pool.length)] : pool[0];
}

/** Save an answer: schedule the card and add the review to the log. Returns the new state. */
export function recordAnswer(
  state: ProgressState,
  card: CardDef,
  correct: boolean,
  elapsedMs: number,
  autoRating: RatingName,
  now: Date,
): { state: ProgressState; entry: ReviewEntry; previous: StoredCard | undefined } {
  const previous = state.cards[card.id];
  const entry: ReviewEntry = {
    id: `${state.deviceId}-${randomId()}`,
    cardId: card.id,
    at: now.toISOString(),
    elapsedMs,
    correct,
    autoRating,
    rating: autoRating,
  };
  return {
    state: {
      ...state,
      cards: { ...state.cards, [card.id]: scheduleCard(previous, autoRating, now) },
      reviews: [...state.reviews, entry],
    },
    entry,
    previous,
  };
}

/** Change the rating of the answer just given (e.g. "I was interrupted"). */
export function overrideRating(
  state: ProgressState,
  entry: ReviewEntry,
  previous: StoredCard | undefined,
  rating: RatingName,
): ProgressState {
  return {
    ...state,
    cards: { ...state.cards, [entry.cardId]: scheduleCard(previous, rating, new Date(entry.at)) },
    reviews: state.reviews.map((r) => (r.id === entry.id ? { ...r, rating } : r)),
  };
}
