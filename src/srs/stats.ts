/** Numbers for the Stats screen, computed from the saved progress. */
import type { Answer, CardDef } from '../cards/types';
import { INTRODUCTION_ORDER, type Note, sameNote } from '../theory';
import { localDay, recentAccuracy } from './session';
import { type ProgressState, State } from './state';

/** A card counts as "mastered" once FSRS expects it to be remembered for at least this many days. */
export const MASTERED_STABILITY_DAYS = 21;

export interface Stats {
  calendar: { day: string; count: number }[];
  perKey: { tonic: Note; total: number; seen: number; mastered: number; accuracy: number | null }[];
  slowest: { cardId: string; msPerTap: number }[];
  mostMissed: { cardId: string; misses: number }[];
}

export function computeStats(
  state: ProgressState,
  cards: readonly CardDef[],
  now: Date,
  taps: (a: Answer) => number,
  days = 84,
): Stats {
  const perDay = new Map<string, number>();
  for (const r of state.reviews) {
    const d = localDay(new Date(r.at));
    perDay.set(d, (perDay.get(d) ?? 0) + 1);
  }
  const calendar: Stats['calendar'] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    calendar.push({ day: localDay(d), count: perDay.get(localDay(d)) ?? 0 });
  }

  const perKey = INTRODUCTION_ORDER.map((tonic) => {
    const own = cards.filter((c) => sameNote(c.keyTonic, tonic));
    const stored = own.map((c) => state.cards[c.id]).filter((c) => !!c);
    return {
      tonic,
      total: own.length,
      seen: stored.length,
      mastered: stored.filter((c) => c.state === State.Review && c.stability >= MASTERED_STABILITY_DAYS).length,
      accuracy: recentAccuracy(state, new Set(own.map((c) => c.id)), state.settings.unlockWindow),
    };
  });

  const byId = new Map(cards.map((c) => [c.id, c]));
  const speed = new Map<string, { total: number; n: number }>();
  const misses = new Map<string, number>();
  for (const r of state.reviews) {
    const card = byId.get(r.cardId);
    if (!card) continue;
    if (r.correct) {
      const s = speed.get(r.cardId) ?? { total: 0, n: 0 };
      s.total += r.elapsedMs / taps(card.answer);
      s.n++;
      speed.set(r.cardId, s);
    } else misses.set(r.cardId, (misses.get(r.cardId) ?? 0) + 1);
  }
  const slowest = [...speed.entries()]
    .map(([cardId, s]) => ({ cardId, msPerTap: s.total / s.n }))
    .sort((a, b) => b.msPerTap - a.msPerTap)
    .slice(0, 10);
  const mostMissed = [...misses.entries()]
    .map(([cardId, n]) => ({ cardId, misses: n }))
    .sort((a, b) => b.misses - a.misses)
    .slice(0, 10);
  return { calendar, perKey, slowest, mostMissed };
}
