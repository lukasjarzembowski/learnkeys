/**
 * VexFlow draws the key signatures. These tests check that VexFlow's built-in
 * key-signature table puts every accidental on the staff position given in the
 * answer key, so the drawn staff can never disagree with what the app teaches.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import VexFlow from 'vexflow/bravura';
import { currentStreak, bestStreak } from '../src/srs/streak';
import { ALL_KEYS, LETTERS, parseNote, toAscii } from '../src/theory';

const ref = JSON.parse(readFileSync(fileURLToPath(new URL('./reference/answer-key.json', import.meta.url)), 'utf8'));

/** VexFlow staff line → note name. Line 0 is the top line of the treble staff (F5); each 0.5 is one step down. */
function lineToPosition(line: number): string {
  const top = LETTERS.indexOf('F') + 7 * 5; // F5 as a diatonic step number
  const step = top - Math.round(line * 2);
  return `${LETTERS[step % 7]}${Math.floor(step / 7)}`;
}

describe('VexFlow key signatures match the answer key', () => {
  type RefKey = { tonic: string; signature_type: string; signature_count: number; treble_clef_positions: string[] };
  it.each((ref.keys as RefKey[]).map((k) => [k.tonic, k] as const))('%s major', (tonic, r) => {
    const acc: { type: string; line: number }[] = VexFlow.keySignature(toAscii(parseNote(tonic)));
    expect(acc.length).toBe(r.signature_count);
    expect(acc.every((a) => a.type === (r.signature_type === 'sharps' ? '#' : 'b'))).toBe(true);
    expect(acc.map((a) => lineToPosition(a.line))).toEqual(r.treble_clef_positions);
  });
  it('every engine key has a VexFlow key signature', () => {
    for (const k of ALL_KEYS) expect(VexFlow.getKeySignatures()[toAscii(k.tonic)]).toBeDefined();
  });
});

describe('streaks', () => {
  const days = new Set(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-10', '2026-11-11', '2026-11-27', '2026-11-28']);
  it('current streak counts back from today', () => {
    expect(currentStreak(days, new Date('2026-11-28T10:00:00'))).toBe(2);
  });
  it('current streak still counts if today is not practised yet', () => {
    expect(currentStreak(days, new Date('2026-11-29T10:00:00'))).toBe(2);
    expect(currentStreak(days, new Date('2026-11-30T10:00:00'))).toBe(0);
  });
  it('best streak is the longest run, also across month ends', () => {
    expect(bestStreak(days)).toBe(3);
    expect(bestStreak(new Set(['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02']))).toBe(4);
    expect(bestStreak(new Set())).toBe(0);
  });
});
