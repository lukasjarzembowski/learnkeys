/**
 * Chords, stacked in thirds (every other letter: C–E–G–B).
 */
import { type Note, noteAbove, toAscii, toDisplay } from './note';
import {
  type Interval,
  MAJOR_SEMITONES,
  intervalAbbrev,
  intervalBetween,
  intervalName,
} from './interval';

export type TriadQuality = 'major' | 'minor' | 'diminished' | 'augmented';
export type SeventhQuality = 'maj7' | '7' | 'm7' | 'm7b5' | 'dim7';
export type ChordQuality = TriadQuality | SeventhQuality;

/** Intervals above the root that define each chord quality. */
export const CHORD_INTERVALS: Record<ChordQuality, readonly string[]> = {
  major: ['M3', 'P5'],
  minor: ['m3', 'P5'],
  diminished: ['m3', 'd5'],
  augmented: ['M3', 'A5'],
  maj7: ['M3', 'P5', 'M7'],
  '7': ['M3', 'P5', 'm7'],
  m7: ['m3', 'P5', 'm7'],
  m7b5: ['m3', 'd5', 'm7'],
  dim7: ['m3', 'd5', 'd7'],
};

export const TRIAD_QUALITIES: readonly TriadQuality[] = ['major', 'minor', 'diminished', 'augmented'];
export const SEVENTH_QUALITIES: readonly SeventhQuality[] = ['maj7', '7', 'm7', 'm7b5', 'dim7'];

export interface ChordTone {
  readonly note: Note;
  /** null for the root, otherwise the interval above the root. */
  readonly interval: Interval | null;
}

export interface Chord {
  readonly root: Note;
  readonly quality: ChordQuality;
  readonly tones: readonly ChordTone[];
}

/** Name the quality of a chord from its notes (root first). Throws if it is not a known quality. */
export function classifyChord(notes: readonly Note[]): ChordQuality {
  const [root, ...rest] = notes;
  const sig = rest.map((n) => intervalAbbrev(intervalBetween(root, n))).join(',');
  const found = (Object.keys(CHORD_INTERVALS) as ChordQuality[]).find(
    (q) => CHORD_INTERVALS[q].join(',') === sig,
  );
  if (!found) throw new Error(`Unknown chord: ${notes.map(toAscii).join(' ')}`);
  return found;
}

/** Make a chord from notes that are already stacked in thirds (root first). */
export function chordFromNotes(notes: readonly Note[]): Chord {
  const root = notes[0];
  return {
    root,
    quality: classifyChord(notes),
    tones: notes.map((n, i) => ({ note: n, interval: i === 0 ? null : intervalBetween(root, n) })),
  };
}

/**
 * Spell a chord from its root and quality, without a key: each tone takes the
 * letter 2, 4 or 6 letters above the root, with the semitones its interval needs.
 */
export function chordFromRoot(root: Note, quality: ChordQuality): Chord {
  const notes = [root];
  for (const abbrev of CHORD_INTERVALS[quality]) {
    const number = Number(abbrev.slice(1));
    const q = abbrev[0];
    const base = MAJOR_SEMITONES[number - 1];
    const perfect = number === 1 || number === 4 || number === 5;
    const offset = perfect
      ? { d: -1, P: 0, A: 1 }[q as 'd' | 'P' | 'A']
      : { d: -2, m: -1, M: 0, A: 1 }[q as 'd' | 'm' | 'M' | 'A'];
    notes.push(noteAbove(root, number - 1, base + (offset as number)));
  }
  return chordFromNotes(notes);
}

export function chordNotes(c: Chord): Note[] {
  return c.tones.map((t) => t.note);
}

export function isSeventh(q: ChordQuality): q is SeventhQuality {
  return (SEVENTH_QUALITIES as readonly string[]).includes(q);
}

/** Role of a chord tone in the answer-key format: "root", "M3", "P5", "m7". */
export function toneRoleAbbrev(t: ChordTone): string {
  return t.interval ? intervalAbbrev(t.interval) : 'root';
}

/** Role for the screen: "root", "major 3rd", "perfect 5th". */
export function toneRoleName(t: ChordTone): string {
  return t.interval ? intervalName(t.interval) : 'root';
}

// ---------- Names ----------

const SYMBOL_SUFFIX: Record<ChordQuality, string> = {
  major: '',
  minor: 'm',
  diminished: 'dim',
  augmented: 'aug',
  maj7: 'maj7',
  '7': '7',
  m7: 'm7',
  m7b5: 'm7b5',
  dim7: 'dim7',
};

/** Chord symbol in answer-key ASCII: "F#m", "E#dim", "G7", "Bm7b5". */
export function chordSymbolAscii(c: Chord): string {
  return toAscii(c.root) + SYMBOL_SUFFIX[c.quality];
}

/** Chord symbol for the screen: "F♯m", "E♯dim", "Bm7♭5". */
export function chordSymbolDisplay(c: Chord): string {
  return toDisplay(c.root) + SYMBOL_SUFFIX[c.quality].replace('b5', '♭5');
}

/** Spelled-out quality names. */
export const QUALITY_LONG_NAMES: Record<ChordQuality, string> = {
  major: 'major',
  minor: 'minor',
  diminished: 'diminished',
  augmented: 'augmented',
  maj7: 'major seventh',
  '7': 'dominant seventh',
  m7: 'minor seventh',
  m7b5: 'half-diminished seventh', // also called "minor 7 flat 5"
  dim7: 'diminished seventh',
};

/** Unambiguous long name: "E minor chord", "G dominant seventh chord". */
export function chordLongName(c: Chord): string {
  return `${toDisplay(c.root)} ${QUALITY_LONG_NAMES[c.quality]} chord`;
}
