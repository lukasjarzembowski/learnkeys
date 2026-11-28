/**
 * Intervals.
 *
 * An interval has a NUMBER (count letters: C→G is C D E F G = 5th) and a
 * QUALITY (perfect, major, minor, diminished, augmented), which depends on the
 * exact number of semitones.
 *
 * Reference: the major scale from the bottom note. Its notes give perfect 1st,
 * major 2nd, major 3rd, perfect 4th, perfect 5th, major 6th, major 7th.
 * The 1st, 4th and 5th are "perfect" numbers (they are never major/minor).
 */
import { type Note, letterIndex, semitonesUp } from './note';

/** Step pattern of the major scale: whole–whole–half–whole–whole–whole–half (2 = whole, 1 = half). */
export const MAJOR_STEPS = [2, 2, 1, 2, 2, 2, 1] as const;

/** Semitones from the tonic to each degree of a major scale: [0, 2, 4, 5, 7, 9, 11]. */
export const MAJOR_SEMITONES: readonly number[] = MAJOR_STEPS.slice(0, 6).reduce<number[]>(
  (acc, step) => [...acc, acc[acc.length - 1] + step],
  [0],
);

/** Interval numbers that are called perfect (index 0 = 1st, 3 = 4th, 4 = 5th). */
const PERFECT_NUMBERS = new Set([0, 3, 4]);

export type Quality = 'P' | 'M' | 'm' | 'd' | 'A';

export interface Interval {
  /** 1–7 (unison up to 7th). */
  readonly number: number;
  readonly quality: Quality;
}

/** The interval going UP from `a` to `b` (within one octave). */
export function intervalBetween(a: Note, b: Note): Interval {
  const steps = (((letterIndex(b.letter) - letterIndex(a.letter)) % 7) + 7) % 7;
  const semis = semitonesUp(a, b);
  let diff = semis - MAJOR_SEMITONES[steps];
  if (diff > 6) diff -= 12;
  if (diff < -6) diff += 12;
  let quality: Quality | undefined;
  if (PERFECT_NUMBERS.has(steps)) {
    quality = ({ [-1]: 'd', 0: 'P', 1: 'A' } as Record<number, Quality>)[diff];
  } else {
    quality = ({ [-2]: 'd', [-1]: 'm', 0: 'M', 1: 'A' } as Record<number, Quality>)[diff];
  }
  if (!quality) throw new Error(`Unsupported interval: ${steps + 1} with ${semis} semitones`);
  return { number: steps + 1, quality };
}

/** Short form used in the answer key: "P5", "M3", "m7", "d5". */
export function intervalAbbrev(i: Interval): string {
  return `${i.quality}${i.number}`;
}

export const QUALITY_NAMES: Record<Quality, string> = {
  P: 'perfect',
  M: 'major',
  m: 'minor',
  d: 'diminished',
  A: 'augmented',
};

export function ordinal(n: number): string {
  return `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
}

/** Long form for the screen: "perfect 5th", "major 3rd". */
export function intervalName(i: Interval): string {
  return `${QUALITY_NAMES[i.quality]} ${ordinal(i.number)}`;
}

export function parseIntervalAbbrev(text: string): Interval {
  return { quality: text[0] as Quality, number: Number(text.slice(1)) };
}
