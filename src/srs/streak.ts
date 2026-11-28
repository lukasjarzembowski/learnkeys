/** Practice streaks: days in a row with at least one answer. */
import { localDay } from './session';

function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return localDay(new Date(y, m - 1, d - 1));
}

/** Current streak: ends today, or yesterday if you have not practised yet today. */
export function currentStreak(days: ReadonlySet<string>, now: Date): number {
  let day = localDay(now);
  if (!days.has(day)) day = previousDay(day);
  let n = 0;
  while (days.has(day)) {
    n++;
    day = previousDay(day);
  }
  return n;
}

/** Longest run of consecutive practice days ever. */
export function bestStreak(days: ReadonlySet<string>): number {
  let best = 0;
  for (const day of days) {
    if (days.has(previousDay(day))) continue; // not the start of a run
    let n = 0;
    let d = day;
    while (days.has(d)) {
      n++;
      const [y, m, dd] = d.split('-').map(Number);
      d = localDay(new Date(y, m - 1, dd + 1));
    }
    best = Math.max(best, n);
  }
  return best;
}
