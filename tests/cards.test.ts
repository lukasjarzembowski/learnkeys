/**
 * Cards: stable IDs, answers that match the answer key, unambiguous wording,
 * answer checking and explanations.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SHARPS_MNEMONIC, lastSharpRuleHolds, secondLastFlatRuleHolds, signatureAid } from '../src/cards/aids';
import { answerText, checkAnswer, tapCount } from '../src/cards/check';
import { explain } from '../src/cards/explain';
import { generateCards } from '../src/cards/generate';
import type { CardDef, Response } from '../src/cards/types';
import { ALL_KEYS, ORDER_OF_SHARPS, note, parseNote, toAscii, type Note } from '../src/theory';

const ref = JSON.parse(readFileSync(fileURLToPath(new URL('./reference/answer-key.json', import.meta.url)), 'utf8'));
type RefKey = (typeof ref.keys)[number];

const all = generateCards();
const allLong = generateCards({ longNames: true, askChordRoot: true });
const byId = new Map(all.map((c) => [c.id, c]));
const notes = (c: CardDef) => (c.answer.type === 'notes' ? c.answer.notes.map(toAscii) : null);

describe('card IDs', () => {
  it('are unique', () => {
    expect(new Set(all.map((c) => c.id)).size).toBe(all.length);
    expect(new Set(allLong.map((c) => c.id)).size).toBe(allLong.length);
  });
  it('have the documented formats', () => {
    for (const id of ['degree:D:5', 'note-degree:D:5', 'note-interval:D:5', 'spell-scale:Eb', 'chord-notes:Em', 'chord-tone:Bm:3',
      'roman-chord:G:6', 'chord-roman:G:6', 'sig-key:Db', 'key-sig:Ab', 'count:B', 'chord-notes:G7', 'roman-chord7:G:5',
      'spell-natural-minor:G#', 'spell-harmonic-minor:A#']) {
      expect(byId.has(id), id).toBe(true);
    }
  });
  it('do not depend on display options (only root cards are added)', () => {
    const longIds = new Set(allLong.map((c) => c.id));
    for (const c of all) expect(longIds.has(c.id)).toBe(true);
    const extra = allLong.filter((c) => !byId.has(c.id));
    expect(extra.every((c) => /^chord-tone:.+:1$/.test(c.id))).toBe(true);
  });
  it('one chord-spelling card per distinct chord', () => {
    const triadSymbols = new Set(ref.keys.flatMap((k: RefKey) => k.triads.map((t: { symbol: string }) => t.symbol)));
    const seventhSymbols = new Set(ref.keys.flatMap((k: RefKey) => k.sevenths.map((t: { symbol: string }) => t.symbol)));
    const chordCards = all.filter((c) => c.kind === 'chord-notes');
    expect(chordCards.filter((c) => c.feature === 'core').map((c) => c.id.split(':')[1]).sort()).toEqual([...triadSymbols].sort());
    expect(chordCards.filter((c) => c.feature === 'sevenths').map((c) => c.id.split(':')[1]).sort()).toEqual([...seventhSymbols].sort());
  });
  it('the major chord on each of the 15 key names is included', () => {
    for (const k of ALL_KEYS) expect(byId.has(`chord-notes:${toAscii(k.tonic)}`)).toBe(true);
  });
  it('seventh-chord and minor cards are behind their switches', () => {
    expect(all.filter((c) => /7:|harmonic|natural/.test(c.id) && !c.id.startsWith('note-interval')).every((c) => c.feature !== 'core')).toBe(true);
  });
});

describe('card answers match the answer key', () => {
  for (const r of ref.keys as RefKey[]) {
    const T = r.tonic;
    it(`${T} major`, () => {
      for (const d of r.scale.slice(1)) {
        expect(notes(byId.get(`degree:${T}:${d.degree}`)!)).toEqual([d.note]);
        expect(byId.get(`note-degree:${T}:${d.degree}`)!.answer).toMatchObject({ degree: d.degree });
        expect(byId.get(`note-interval:${T}:${d.degree}`)!.answer).toMatchObject({ interval: d.interval_from_tonic });
      }
      expect(notes(byId.get(`spell-scale:${T}`)!)).toEqual(r.scale.map((d: { note: string }) => d.note));
      for (const [chords, suffix] of [[r.triads, ''], [r.sevenths, '7']] as const) {
        for (const c of chords) {
          const rc = byId.get(`roman-chord${suffix}:${T}:${c.degree}`)!;
          expect(rc.answer).toMatchObject({ type: 'chord', quality: c.quality });
          expect(rc.answer.type === 'chord' && toAscii(rc.answer.root)).toBe(c.notes[0]);
          expect(byId.get(`chord-roman${suffix}:${T}:${c.degree}`)!.answer).toMatchObject({ roman: c.roman });
          expect(notes(byId.get(`chord-notes:${c.symbol}`)!)).toEqual(c.notes);
          for (const tone of c.tones.slice(1)) {
            expect(notes(byId.get(`chord-tone:${c.symbol}:${tone.role.slice(1)}`)!)).toEqual([tone.note]);
          }
        }
      }
      const sk = byId.get(`sig-key:${T}`)!;
      expect(sk.answer.type === 'key' && [toAscii(sk.answer.major), toAscii(sk.answer.minor) + 'm']).toEqual([T, r.relative_minor]);
      if (r.signature_count) expect(notes(byId.get(`key-sig:${T}`)!)).toEqual(r.signature_accidentals);
      expect(byId.get(`count:${T}`)!.answer).toMatchObject({ count: r.signature_count, kind: r.signature_type });
      const m = r.relative_minor.slice(0, -1);
      expect(notes(byId.get(`spell-natural-minor:${m}`)!)).toEqual(r.relative_natural_minor);
      expect(notes(byId.get(`spell-harmonic-minor:${m}`)!)).toEqual(r.relative_harmonic_minor);
    });
  }
});

/** "C major" or "A minor" must always say scale, chord, or "the key of". */
function ambiguous(text: string): string[] {
  const bad: string[] = [];
  const re = /([A-G][♭♯𝄫𝄪]?) (major|minor)\b/g;
  for (const m of text.matchAll(re)) {
    const before = text.slice(0, m.index);
    const after = text.slice(m.index! + m[0].length);
    const okAfter = /^ (scale|chord|seventh chord)/.test(after);
    const okBefore = /key of $/.test(before);
    if (!okAfter && !okBefore) bad.push(`${m[0]} in: ${text}`);
  }
  return bad;
}

/** A plausible wrong response for each card, to exercise the explanations. */
function wrongResponse(c: CardDef): Response {
  const a = c.answer;
  const shift = (n: Note): Note => note(n.letter, n.acc === 1 ? 0 : 1);
  switch (a.type) {
    case 'notes':
      return { type: 'notes', notes: a.notes.map((n, i) => (i === a.notes.length - 1 ? shift(n) : n)) };
    case 'degree':
      return { type: 'degree', degree: (a.degree % 7) + 1 };
    case 'interval':
      return { type: 'interval', interval: a.interval === 'm2' ? 'M2' : 'm2' };
    case 'roman':
      return { type: 'roman', roman: a.choices.find((x) => x.value !== a.roman)!.value };
    case 'chord':
      return { type: 'chord', root: a.root, quality: a.quality === 'minor' ? 'major' : 'minor' };
    case 'key':
      return { type: 'key', major: a.major, minor: shift(a.minor) };
    case 'count':
      return { type: 'count', count: (a.count + 1) % 8, kind: 'sharps' };
  }
}

function rightResponse(c: CardDef): Response {
  const a = c.answer;
  switch (a.type) {
    case 'interval':
      return { type: 'interval', interval: a.interval };
    case 'roman':
      return { type: 'roman', roman: a.roman };
    case 'chord':
      return { type: 'chord', root: a.root, quality: a.quality };
    default:
      return a as Response;
  }
}

describe('wording is unambiguous', () => {
  it('in every question', () => {
    expect([...all, ...allLong].flatMap((c) => ambiguous(c.prompt))).toEqual([]);
  });
  it('in every explanation and answer text', () => {
    const problems: string[] = [];
    for (const opts of [{ longNames: false, askChordRoot: false }, { longNames: true, askChordRoot: true }]) {
      for (const c of generateCards(opts)) {
        for (const resp of [rightResponse(c), wrongResponse(c)]) {
          const res = checkAnswer(c.answer, resp);
          for (const line of [...explain(c, resp, res, opts), answerText(c.answer, opts)]) problems.push(...ambiguous(line));
        }
      }
    }
    expect(problems).toEqual([]);
  });
  it('scale questions and chord questions are kept apart', () => {
    expect(byId.get('degree:D:3')!.prompt).toBe('What is the 3rd degree of the D major scale?');
    expect(byId.get('chord-tone:Dm:3')!.prompt).toBe('What is the 3rd of the D minor chord?');
    expect(notes(byId.get('degree:D:3')!)).toEqual(['F#']);
    expect(notes(byId.get('chord-tone:Dm:3')!)).toEqual(['F']);
  });
  it('uses ♯ ♭ symbols, never # or b, in text', () => {
    for (const c of all) expect(c.prompt).not.toMatch(/[A-G](#|b)\b/);
  });
});

describe('checking answers', () => {
  it('right answers are correct, wrong ones are not', () => {
    for (const c of all) {
      expect(checkAnswer(c.answer, rightResponse(c)).correct, c.id).toBe(true);
      expect(checkAnswer(c.answer, wrongResponse(c)).correct, c.id).toBe(false);
    }
  });
  it('multi-note answers are checked in order and the wrong note is marked', () => {
    const c = byId.get('spell-scale:F#')!;
    const given = ['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'F'].map(parseNote);
    expect(checkAnswer(c.answer, { type: 'notes', notes: given })).toEqual({ correct: false, wrongParts: [6] });
    const swapped = ['F#', 'A#', 'G#', 'B', 'C#', 'D#', 'E#'].map(parseNote);
    expect(checkAnswer(c.answer, { type: 'notes', notes: swapped }).wrongParts).toEqual([1, 2]);
  });
  it('a same-piano-key note with the wrong letter is wrong', () => {
    const c = byId.get('degree:F#:7')!;
    expect(checkAnswer(c.answer, { type: 'notes', notes: [parseNote('F')] }).correct).toBe(false);
    expect(checkAnswer(c.answer, { type: 'notes', notes: [parseNote('E#')] }).correct).toBe(true);
  });
  it('count of 0 needs no sharp/flat choice', () => {
    const c = byId.get('count:C')!;
    expect(checkAnswer(c.answer, { type: 'count', count: 0, kind: 'none' }).correct).toBe(true);
    expect(tapCount(c.answer)).toBe(1);
  });
  it('tap counts scale with the number of notes', () => {
    expect(tapCount(byId.get('spell-scale:D')!.answer)).toBe(7);
    expect(tapCount(byId.get('chord-notes:Em')!.answer)).toBe(3);
    expect(tapCount(byId.get('roman-chord:G:6')!.answer)).toBe(2);
    expect(tapCount(byId.get('degree:D:5')!.answer)).toBe(1);
  });
});

describe('explanations', () => {
  const opts = { longNames: false, askChordRoot: false };
  it('explains the enharmonic mistake from the brief', () => {
    const c = byId.get('degree:F#:7')!;
    const resp: Response = { type: 'notes', notes: [parseNote('F')] };
    const lines = explain(c, resp, checkAnswer(c.answer, resp), opts);
    expect(lines).toContain('F is the same piano key as E♯, but in the F♯ major scale every letter appears once, so the 7th degree is E♯.');
  });
  it('labels chord tones with their roles', () => {
    const c = byId.get('chord-notes:E')!;
    expect(explain(c, null, null, opts)[0]).toBe('E major chord: E (root), G♯ (major 3rd), B (perfect 5th).');
  });
  it('every explanation mentions the correct answer', () => {
    for (const c of all) {
      const resp = wrongResponse(c);
      const text = explain(c, resp, checkAnswer(c.answer, resp), opts).join(' ');
      if (c.answer.type === 'notes') for (const n of c.answer.notes) expect(text, c.id).toContain(n.letter);
      expect(text.length, c.id).toBeGreaterThan(20);
    }
  });
});

describe('memory aids', () => {
  it('the sharps sentence spells the order of sharps', () => {
    expect(SHARPS_MNEMONIC.split(' ').map((w) => w[0])).toEqual([...ORDER_OF_SHARPS]);
  });
  it('last sharp is a half step below the key name, in every sharp key', () => {
    for (const k of ALL_KEYS.filter((k) => k.signature.type === 'sharps')) expect(lastSharpRuleHolds(k)).toBe(true);
  });
  it('second-to-last flat is the key name, in every flat key except F', () => {
    for (const k of ALL_KEYS.filter((k) => k.signature.type === 'flats')) {
      expect(secondLastFlatRuleHolds(k)).toBe(toAscii(k.tonic) !== 'F');
    }
  });
  it('every key has an aid', () => {
    for (const k of ALL_KEYS) expect(signatureAid(k)).not.toBe('');
  });
});
