/**
 * Everything saved about the person's progress. Plain JSON (no Date objects),
 * so it can be stored on the device and synced between devices.
 */
import { type Card as FsrsCard, Rating, State, createEmptyCard, fsrs } from 'ts-fsrs';
import { DEFAULT_SETTINGS, type Settings } from './settings';
import type { RatingName } from './rating';

export const SCHEMA_VERSION = 1;

/** FSRS card state with dates as ISO strings. */
export interface StoredCard {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: State;
  last_review: string | null;
}

/** One answer. The log only ever grows; entries are merged between devices by `id`. */
export interface ReviewEntry {
  id: string;
  cardId: string;
  /** When the answer was given (ISO). */
  at: string;
  elapsedMs: number;
  correct: boolean;
  autoRating: RatingName;
  /** Final rating (differs from autoRating if the person overrode it). */
  rating: RatingName;
}

export interface ProgressState {
  schemaVersion: number;
  deviceId: string;
  cards: Record<string, StoredCard>;
  reviews: ReviewEntry[];
  settings: Settings;
  /** Tonics (ASCII, e.g. "Bb") whose lesson has been shown. */
  lessonsSeen: string[];
}

export function emptyState(deviceId = randomId()): ProgressState {
  return {
    schemaVersion: SCHEMA_VERSION,
    deviceId,
    cards: {},
    reviews: [],
    settings: { ...DEFAULT_SETTINGS },
    lessonsSeen: [],
  };
}

export function randomId(): string {
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------- FSRS ----------

const scheduler = fsrs({ enable_fuzz: false });

const RATING: Record<RatingName, Rating.Again | Rating.Hard | Rating.Good | Rating.Easy> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

function toStored(c: FsrsCard): StoredCard {
  return {
    due: c.due.toISOString(),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? c.last_review.toISOString() : null,
  };
}

function fromStored(c: StoredCard): FsrsCard {
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined };
}

/** Schedule a card after an answer. `previous` is undefined for a new card. */
export function scheduleCard(previous: StoredCard | undefined, rating: RatingName, now: Date): StoredCard {
  const card = previous ? fromStored(previous) : createEmptyCard(now);
  return toStored(scheduler.next(card, now, RATING[rating]).card);
}

export function isDue(c: StoredCard | undefined, now: Date): boolean {
  return !!c && new Date(c.due).getTime() <= now.getTime();
}

export { State };
