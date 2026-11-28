/**
 * Automatic rating from correctness and speed.
 * wrong → Again; correct and fast → Easy; correct → Good; correct but slow → Hard.
 * Limits are per tap, so a 7-note scale gets 7 × the one-note limit.
 */
import type { Settings } from './settings';

export type RatingName = 'again' | 'hard' | 'good' | 'easy';

export function autoRating(
  correct: boolean,
  elapsedMs: number,
  taps: number,
  s: Pick<Settings, 'easySecondsPerTap' | 'goodSecondsPerTap'>,
): RatingName {
  if (!correct) return 'again';
  const seconds = elapsedMs / 1000;
  if (seconds <= s.easySecondsPerTap * taps) return 'easy';
  if (seconds <= s.goodSecondsPerTap * taps) return 'good';
  return 'hard';
}
