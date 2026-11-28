/**
 * Major keys, key signatures, and everything built on them.
 *
 * Nothing here is typed in by hand: the 15 keys come from walking the circle of
 * fifths from C, and every scale, chord and signature is computed.
 */
import { type Letter, type Note, letterAbove, note, noteAbove, sameNote, toAscii, toDisplay } from './note';
import { type Interval, intervalBetween } from './interval';
import { harmonicMinorScale, majorScale, naturalMinorScale } from './scale';
import {
  type Chord,
  type SeventhQuality,
  type TriadQuality,
  chordFromNotes,
} from './chord';

/** Most sharps or flats a key signature can have (one per letter). */
const MAX_ACCIDENTALS = 7;

/** Tonics of the sharp keys: C, then each a perfect 5th (4 letters, 7 semitones) above the last. */
export const SHARP_KEY_TONICS: readonly Note[] = walk(note('C'), 4, 7);
/** Tonics of the flat keys: F, B♭, … each a perfect 4th (3 letters, 5 semitones) above the last. */
export const FLAT_KEY_TONICS: readonly Note[] = walk(note('C'), 3, 5).slice(1);

function walk(start: Note, letterSteps: number, semis: number): Note[] {
  const out = [start];
  for (let i = 0; i < MAX_ACCIDENTALS; i++) out.push(noteAbove(out[out.length - 1], letterSteps, semis));
  return out;
}

/** All 15 major-key tonics: sharp keys (C … C♯) then flat keys (F … C♭). */
export const ALL_TONICS: readonly Note[] = [...SHARP_KEY_TONICS, ...FLAT_KEY_TONICS];

/**
 * Order in which new keys are introduced: C, then alternately one more sharp
 * and one more flat: C, G, F, D, B♭, A, E♭, …, C♯, C♭.
 */
export const INTRODUCTION_ORDER: readonly Note[] = (() => {
  const out = [note('C')];
  for (let i = 1; i <= MAX_ACCIDENTALS; i++) out.push(SHARP_KEY_TONICS[i], FLAT_KEY_TONICS[i - 1]);
  return out;
})();

/**
 * Order of sharps (F C G D A E B): the sharp that each new key on the sharp side
 * adds compared with the key before it. Order of flats is found the same way.
 */
function orderOfAdded(tonics: readonly Note[]): Letter[] {
  const out: Letter[] = [];
  let previous = majorScale(tonics[0]);
  for (const tonic of tonics.slice(1)) {
    const scale = majorScale(tonic);
    const changed = scale.filter((n) => !previous.some((p) => sameNote(p, n)));
    if (changed.length !== 1) throw new Error(`Expected one new accidental in ${toAscii(tonic)} major`);
    out.push(changed[0].letter);
    previous = scale;
  }
  return out;
}

export const ORDER_OF_SHARPS: readonly Letter[] = orderOfAdded(SHARP_KEY_TONICS);
export const ORDER_OF_FLATS: readonly Letter[] = orderOfAdded([note('C'), ...FLAT_KEY_TONICS]);

export type SignatureType = 'sharps' | 'flats' | 'none';

export interface KeySignature {
  readonly type: SignatureType;
  /** Accidentals in the order they are written (order of sharps or of flats). */
  readonly accidentals: readonly Note[];
}

export function keySignature(tonic: Note): KeySignature {
  const scale = majorScale(tonic);
  const sharps = scale.filter((n) => n.acc > 0);
  const flats = scale.filter((n) => n.acc < 0);
  if (sharps.length && flats.length) throw new Error(`Mixed signature in ${toAscii(tonic)} major`);
  if (sharps.length) {
    return { type: 'sharps', accidentals: ORDER_OF_SHARPS.filter((l) => sharps.some((n) => n.letter === l)).map((l) => note(l, 1)) };
  }
  if (flats.length) {
    return { type: 'flats', accidentals: ORDER_OF_FLATS.filter((l) => flats.some((n) => n.letter === l)).map((l) => note(l, -1)) };
  }
  return { type: 'none', accidentals: [] };
}

/**
 * Treble-clef staff positions of key-signature accidentals.
 *
 * Notation convention: on the treble clef, sharps are written between A4 (second
 * space) and G5 (space above the staff); flats between F4 (first space) and E5
 * (fourth space). Each range holds each letter exactly once, so the position of
 * each accidental follows from its letter.
 */
export interface StaffPosition {
  readonly letter: Letter;
  readonly octave: number;
}

const TREBLE_SHARP_LOWEST: StaffPosition = { letter: 'A', octave: 4 };
const TREBLE_FLAT_LOWEST: StaffPosition = { letter: 'F', octave: 4 };

function positionInRange(letter: Letter, lowest: StaffPosition): StaffPosition {
  let l = lowest.letter;
  let octave = lowest.octave;
  for (let i = 0; i < 7; i++) {
    if (l === letter) return { letter, octave };
    l = letterAbove(l, 1);
    if (l === 'C') octave++;
  }
  throw new Error('unreachable');
}

export function trebleClefPositions(sig: KeySignature): StaffPosition[] {
  if (sig.type === 'none') return [];
  const lowest = sig.type === 'sharps' ? TREBLE_SHARP_LOWEST : TREBLE_FLAT_LOWEST;
  return sig.accidentals.map((n) => positionInRange(n.letter, lowest));
}

export function staffPositionText(p: StaffPosition): string {
  return `${p.letter}${p.octave}`;
}

// ---------- Everything about one major key ----------

export interface Degree {
  /** 1–7 */
  readonly degree: number;
  readonly note: Note;
  readonly intervalFromTonic: Interval;
}

export interface DiatonicChord {
  readonly degree: number;
  readonly roman: string;
  readonly chord: Chord;
}

export interface MajorKey {
  readonly tonic: Note;
  readonly scale: readonly Note[];
  readonly degrees: readonly Degree[];
  readonly signature: KeySignature;
  readonly trebleClefPositions: readonly StaffPosition[];
  /** Tonic of the relative minor: the 6th degree of the major scale. */
  readonly relativeMinor: Note;
  readonly naturalMinor: readonly Note[];
  readonly harmonicMinor: readonly Note[];
  readonly triads: readonly DiatonicChord[];
  readonly sevenths: readonly DiatonicChord[];
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/** Roman numeral: upper case for major, lower case for minor and diminished, ° for diminished. */
export function romanNumeral(degree: number, triad: TriadQuality, seventh?: SeventhQuality): string {
  let r = ROMAN[degree - 1];
  if (triad === 'minor' || triad === 'diminished') r = r.toLowerCase();
  if (triad === 'augmented') r += '+';
  if (!seventh) return r + (triad === 'diminished' ? '°' : '');
  return r + { maj7: 'maj7', '7': '7', m7: '7', m7b5: 'ø7', dim7: '°7' }[seventh];
}

export function majorKey(tonic: Note): MajorKey {
  const scale = majorScale(tonic);
  if (new Set(scale.map((n) => n.letter)).size !== 7) throw new Error('Scale must use each letter once');
  const signature = keySignature(tonic);
  const relativeMinor = scale[5];
  const stack = (i: number, size: number) => Array.from({ length: size }, (_, k) => scale[(i + 2 * k) % 7]);
  const triads = scale.map((_, i) => {
    const chord = chordFromNotes(stack(i, 3));
    return { degree: i + 1, roman: romanNumeral(i + 1, chord.quality as TriadQuality), chord };
  });
  const sevenths = scale.map((_, i) => {
    const chord = chordFromNotes(stack(i, 4));
    const triadQuality = triads[i].chord.quality as TriadQuality;
    return { degree: i + 1, roman: romanNumeral(i + 1, triadQuality, chord.quality as SeventhQuality), chord };
  });
  return {
    tonic,
    scale,
    degrees: scale.map((n, i) => ({ degree: i + 1, note: n, intervalFromTonic: intervalBetween(tonic, n) })),
    signature,
    trebleClefPositions: trebleClefPositions(signature),
    relativeMinor,
    naturalMinor: naturalMinorScale(relativeMinor),
    harmonicMinor: harmonicMinorScale(relativeMinor),
    triads,
    sevenths,
  };
}

/** All 15 major keys, in circle order (sharp side, then flat side). */
export const ALL_KEYS: readonly MajorKey[] = ALL_TONICS.map(majorKey);

export function findKey(tonic: Note): MajorKey {
  const k = ALL_KEYS.find((key) => sameNote(key.tonic, tonic));
  if (!k) throw new Error(`No major key on ${toAscii(tonic)}`);
  return k;
}

/** Unambiguous names: "F♯ major scale", "the key of F♯ major", "D♯ minor". */
export function majorKeyName(tonic: Note): string {
  return `${toDisplay(tonic)} major`;
}
export function minorKeyName(tonic: Note): string {
  return `${toDisplay(tonic)} minor`;
}

