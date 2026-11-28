/**
 * Checking answers. Multi-note answers are checked in order, note by note.
 * Notes must match exactly (letter AND accidental): E♯ is not F.
 */
import { chordFromRoot, intervalName, parseIntervalAbbrev, sameNote, toDisplay } from '../theory';
import { chordName } from './names';
import type { Answer, CardOptions, Response } from './types';

export interface CheckResult {
  correct: boolean;
  /** Which parts were wrong: note positions for note answers; 0/1 for two-step answers. */
  wrongParts: number[];
}

export function checkAnswer(answer: Answer, response: Response): CheckResult {
  const wrong: number[] = [];
  const mark = (ok: boolean, i: number) => {
    if (!ok) wrong.push(i);
  };
  if (answer.type !== response.type) return { correct: false, wrongParts: [0] };
  switch (answer.type) {
    case 'notes': {
      const r = response as Extract<Response, { type: 'notes' }>;
      const n = Math.max(answer.notes.length, r.notes.length);
      for (let i = 0; i < n; i++) {
        const a = answer.notes[i];
        const b = r.notes[i];
        mark(!!a && !!b && sameNote(a, b), i);
      }
      break;
    }
    case 'degree':
      mark(answer.degree === (response as Extract<Response, { type: 'degree' }>).degree, 0);
      break;
    case 'interval':
      mark(answer.interval === (response as Extract<Response, { type: 'interval' }>).interval, 0);
      break;
    case 'roman':
      mark(answer.roman === (response as Extract<Response, { type: 'roman' }>).roman, 0);
      break;
    case 'chord': {
      const r = response as Extract<Response, { type: 'chord' }>;
      mark(sameNote(answer.root, r.root), 0);
      mark(answer.quality === r.quality, 1);
      break;
    }
    case 'key': {
      const r = response as Extract<Response, { type: 'key' }>;
      mark(sameNote(answer.major, r.major), 0);
      mark(sameNote(answer.minor, r.minor), 1);
      break;
    }
    case 'count': {
      const r = response as Extract<Response, { type: 'count' }>;
      mark(answer.count === r.count, 0);
      mark(answer.count === 0 || answer.kind === r.kind, 1);
      break;
    }
  }
  return { correct: wrong.length === 0, wrongParts: wrong };
}

/** How many taps an answer takes. Time limits are multiplied by this. */
export function tapCount(answer: Answer): number {
  switch (answer.type) {
    case 'notes':
      return answer.notes.length;
    case 'chord':
    case 'key':
      return 2;
    case 'count':
      return answer.count === 0 ? 1 : 2;
    default:
      return 1;
  }
}

/** The correct answer as text for the screen. */
export function answerText(answer: Answer, opts: Pick<CardOptions, 'longNames'>): string {
  switch (answer.type) {
    case 'notes':
      return answer.notes.map(toDisplay).join(' ');
    case 'degree':
      return String(answer.degree);
    case 'interval':
      return intervalName(parseIntervalAbbrev(answer.interval));
    case 'roman':
      return answer.choices.find((c) => c.value === answer.roman)?.label ?? answer.roman;
    case 'chord':
      return chordName(chordFromRoot(answer.root, answer.quality), opts);
    case 'key':
      return `the key of ${toDisplay(answer.major)} major / the key of ${toDisplay(answer.minor)} minor`;
    case 'count':
      return answer.count === 0
        ? 'no sharps or flats'
        : `${answer.count} ${answer.kind === 'sharps' ? (answer.count === 1 ? 'sharp' : 'sharps') : answer.count === 1 ? 'flat' : 'flats'}`;
  }
}
