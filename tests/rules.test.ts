/**
 * Extra rule tests: properties that must hold no matter what the answer key says.
 */
import { describe, expect, it } from 'vitest';
import {
  ALL_KEYS,
  CHORD_INTERVALS,
  INTRODUCTION_ORDER,
  MAJOR_STEPS,
  NATURAL_MINOR_STEPS,
  ORDER_OF_FLATS,
  ORDER_OF_SHARPS,
  chordFromRoot,
  chordNotes,
  chordSymbolDisplay,
  findKey,
  intervalBetween,
  intervalName,
  majorScale,
  parseNote,
  pitchClass,
  samePianoKey,
  toAscii,
  toDisplay,
  type ChordQuality,
} from '../src/theory';

const allScaleLike = ALL_KEYS.flatMap((k) => [
  [`${toAscii(k.tonic)} major`, k.scale],
  [`${toAscii(k.relativeMinor)} natural minor`, k.naturalMinor],
  [`${toAscii(k.relativeMinor)} harmonic minor`, k.harmonicMinor],
] as const);

describe('every scale has 7 different letters', () => {
  it.each(allScaleLike)('%s', (_name, scale) => {
    expect(new Set(scale.map((n) => n.letter)).size).toBe(7);
  });
});

describe('enharmonic keys use the same piano keys', () => {
  it.each([['B', 'Cb'], ['F#', 'Gb'], ['C#', 'Db']])('%s major and %s major', (a, b) => {
    const pa = findKey(parseNote(a)).scale.map(pitchClass);
    const pb = findKey(parseNote(b)).scale.map(pitchClass);
    expect(pa).toEqual(pb); // same keys, degree by degree
    // ...but different notes: no note is spelled the same
    const na = findKey(parseNote(a)).scale.map(toAscii);
    const nb = findKey(parseNote(b)).scale.map(toAscii);
    expect(na.filter((n) => nb.includes(n))).toEqual([]);
  });
  it('F♯ and G♭ are the same piano key but different notes', () => {
    expect(samePianoKey(parseNote('F#'), parseNote('Gb'))).toBe(true);
    expect(toAscii(parseNote('F#'))).not.toBe(toAscii(parseNote('Gb')));
  });
});

describe('order of sharps and flats', () => {
  it('sharps are added in the order F C G D A E B', () => {
    expect(ORDER_OF_SHARPS.join(' ')).toBe('F C G D A E B');
  });
  it('flats are added in the order B E A D G C F (sharps backwards)', () => {
    expect(ORDER_OF_FLATS.join(' ')).toBe('B E A D G C F');
    expect([...ORDER_OF_FLATS]).toEqual([...ORDER_OF_SHARPS].reverse());
  });
  it.each(ALL_KEYS.map((k) => [toAscii(k.tonic), k] as const))(
    '%s major: signature is the first N of the order',
    (_t, k) => {
      const order = k.signature.type === 'flats' ? ORDER_OF_FLATS : ORDER_OF_SHARPS;
      expect(k.signature.accidentals.map((n) => n.letter)).toEqual(order.slice(0, k.signature.accidentals.length));
    },
  );
});

describe('double sharps and double flats', () => {
  it('no major-key content needs 𝄪 or 𝄫', () => {
    for (const k of ALL_KEYS) {
      const notes = [
        ...k.scale,
        ...k.signature.accidentals,
        ...k.triads.flatMap((c) => chordNotes(c.chord)),
        ...k.sevenths.flatMap((c) => chordNotes(c.chord)),
        ...k.naturalMinor,
      ];
      expect(notes.filter((n) => Math.abs(n.acc) === 2).map(toAscii)).toEqual([]);
    }
  });
  it('they only appear in harmonic minor: F𝄪 in G♯ minor, C𝄪 in D♯ minor, G𝄪 in A♯ minor', () => {
    const found = ALL_KEYS.flatMap((k) =>
      k.harmonicMinor.filter((n) => Math.abs(n.acc) === 2).map((n) => `${toDisplay(n)} in ${toDisplay(k.relativeMinor)} minor`),
    );
    expect(found.sort()).toEqual(['C𝄪 in D♯ minor', 'F𝄪 in G♯ minor', 'G𝄪 in A♯ minor']);
  });
});

describe('interval names from the tonic of a major scale', () => {
  const expected = ['perfect 1st', 'major 2nd', 'major 3rd', 'perfect 4th', 'perfect 5th', 'major 6th', 'major 7th'];
  it.each(ALL_KEYS.map((k) => [toAscii(k.tonic), k] as const))('%s major', (_t, k) => {
    expect(k.degrees.map((d) => intervalName(d.intervalFromTonic))).toEqual(expected);
  });
});

describe('construction rules agree with each other', () => {
  it('relative minor steps are the major steps started from the 6th degree', () => {
    expect([...NATURAL_MINOR_STEPS]).toEqual([...MAJOR_STEPS.slice(5), ...MAJOR_STEPS.slice(0, 5)]);
  });
  it.each(ALL_KEYS.map((k) => [toAscii(k.tonic), k] as const))(
    '%s: natural minor = major scale started from the 6th degree',
    (_t, k) => {
      expect(k.naturalMinor.map(toAscii)).toEqual([...k.scale.slice(5), ...k.scale.slice(0, 5)].map(toAscii));
    },
  );
  it.each(ALL_KEYS.map((k) => [toAscii(k.tonic), k] as const))(
    '%s: diatonic chords match chords spelled from the root alone',
    (_t, k) => {
      for (const c of [...k.triads, ...k.sevenths]) {
        const fromRoot = chordFromRoot(c.chord.root, c.chord.quality as ChordQuality);
        expect(chordNotes(fromRoot).map(toAscii)).toEqual(chordNotes(c.chord).map(toAscii));
      }
    },
  );
  it('chord tones are stacked in thirds (every other letter)', () => {
    for (const k of ALL_KEYS) {
      for (const c of [...k.triads, ...k.sevenths]) {
        c.chord.tones.forEach((t, i) => {
          if (t.interval) expect(t.interval.number).toBe(2 * i + 1);
        });
      }
    }
  });
  it('a 7-note major scale wraps back to the tonic an octave higher', () => {
    for (const k of ALL_KEYS) {
      const total = MAJOR_STEPS.reduce((a, b) => a + b, 0);
      expect(total).toBe(12);
      expect(intervalBetween(k.scale[6], k.tonic).number).toBe(2); // 7th → octave is a 2nd
    }
  });
});

describe('spot checks from the brief', () => {
  const scale = (t: string) => majorScale(parseNote(t)).map(toDisplay).join(' ');
  it('F♯ major scale', () => expect(scale('F#')).toBe('F♯ G♯ A♯ B C♯ D♯ E♯'));
  it('C♭ major scale', () => expect(scale('Cb')).toBe('C♭ D♭ E♭ F♭ G♭ A♭ B♭'));
  it('G major chords', () => {
    expect(findKey(parseNote('G')).triads.map((c) => `${c.roman}=${chordSymbolDisplay(c.chord)}`).join(' ')).toBe(
      'I=G ii=Am iii=Bm IV=C V=D vi=Em vii°=F♯dim',
    );
  });
  it('5 flats → D♭ major / B♭ minor', () => {
    const k = ALL_KEYS.find((x) => x.signature.type === 'flats' && x.signature.accidentals.length === 5)!;
    expect(k.signature.accidentals.map(toDisplay).join(' ')).toBe('B♭ E♭ A♭ D♭ G♭');
    expect(toDisplay(k.tonic)).toBe('D♭');
    expect(toDisplay(k.relativeMinor)).toBe('B♭');
  });
  it('E major chord: E (root), G♯ (major 3rd), B (perfect 5th)', () => {
    const c = chordFromRoot(parseNote('E'), 'major');
    expect(c.tones.map((t) => `${toDisplay(t.note)} (${t.interval ? intervalName(t.interval) : 'root'})`).join(', ')).toBe(
      'E (root), G♯ (major 3rd), B (perfect 5th)',
    );
  });
  it('G7 = G B D F', () => expect(chordNotes(chordFromRoot(parseNote('G'), '7')).map(toDisplay).join(' ')).toBe('G B D F'));
  it('introduction order around the circle of fifths', () => {
    expect(INTRODUCTION_ORDER.map(toDisplay).join(' ')).toBe('C G F D B♭ A E♭ E A♭ B D♭ F♯ G♭ C♯ C♭');
  });
  it('every chord quality definition has the right number of tones', () => {
    for (const [q, ints] of Object.entries(CHORD_INTERVALS)) {
      expect(ints.length).toBe(['maj7', '7', 'm7', 'm7b5', 'dim7'].includes(q) ? 3 : 2);
    }
  });
});
