/**
 * Notes.
 *
 * A note is a LETTER plus an ACCIDENTAL NUMBER:
 *   -2 = double flat (𝄫), -1 = flat (♭), 0 = natural, +1 = sharp (♯), +2 = double sharp (𝄪).
 *
 * We never store a note only as a piano key (a "pitch class", 0–11), because
 * F♯ and G♭ are the same piano key but different notes.
 */

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
export type Letter = (typeof LETTERS)[number];
export type Accidental = -2 | -1 | 0 | 1 | 2;

export interface Note {
  readonly letter: Letter;
  readonly acc: Accidental;
}

/** Semitones above C for each natural (white-key) letter. This is the only "physical" fact we need. */
const NATURAL_SEMITONES: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function note(letter: Letter, acc: Accidental = 0): Note {
  return { letter, acc };
}

export function letterIndex(letter: Letter): number {
  return LETTERS.indexOf(letter);
}

/** The letter `steps` letters above `letter` (wrapping B → C). */
export function letterAbove(letter: Letter, steps: number): Letter {
  return LETTERS[(((letterIndex(letter) + steps) % 7) + 7) % 7];
}

/** Piano key within the octave, 0 = C … 11 = B. Used for comparing sounds, never for storing notes. */
export function pitchClass(n: Note): number {
  return (((NATURAL_SEMITONES[n.letter] + n.acc) % 12) + 12) % 12;
}

/** Semitones going UP from `a` to `b` within one octave (0–11). */
export function semitonesUp(a: Note, b: Note): number {
  return (((pitchClass(b) - pitchClass(a)) % 12) + 12) % 12;
}

export function sameNote(a: Note, b: Note): boolean {
  return a.letter === b.letter && a.acc === b.acc;
}

/** Same piano key (e.g. F♯ and G♭), whether or not they are the same note. */
export function samePianoKey(a: Note, b: Note): boolean {
  return pitchClass(a) === pitchClass(b);
}

/**
 * The note that is `letterSteps` letters and `semitones` semitones above `root`.
 * Example: noteAbove(D, 2, 4) = F♯ (two letters up from D is F; 4 semitones up is F♯).
 */
export function noteAbove(root: Note, letterSteps: number, semitones: number): Note {
  const letter = letterAbove(root.letter, letterSteps);
  const target = NATURAL_SEMITONES[root.letter] + root.acc + semitones;
  let diff = (((target - NATURAL_SEMITONES[letter]) % 12) + 12) % 12;
  if (diff > 6) diff -= 12;
  if (diff < -2 || diff > 2) {
    throw new Error(`No note with letter ${letter} lies ${semitones} semitones above ${toAscii(root)}`);
  }
  return note(letter, diff as Accidental);
}

// ---------- Text formats ----------

const ASCII: Record<Accidental, string> = { [-2]: 'bb', [-1]: 'b', 0: '', 1: '#', 2: '##' };
const SYMBOL: Record<Accidental, string> = { [-2]: '𝄫', [-1]: '♭', 0: '', 1: '♯', 2: '𝄪' };

/** ASCII format used in the answer key: "F#", "Bb", "C##". */
export function toAscii(n: Note): string {
  return n.letter + ASCII[n.acc];
}

/** Display format for the screen: "F♯", "B♭", "C𝄪". */
export function toDisplay(n: Note): string {
  return n.letter + SYMBOL[n.acc];
}

export function accidentalSymbol(acc: Accidental): string {
  return SYMBOL[acc];
}

/** Parse "F#", "Bb", "C##", "Ebb", or the symbols ♯ ♭ 𝄪 𝄫. */
export function parseNote(text: string): Note {
  const letter = text[0] as Letter;
  if (!LETTERS.includes(letter)) throw new Error(`Not a note: ${text}`);
  const rest = text.slice(1);
  const table: Record<string, Accidental> = {
    '': 0, '#': 1, '##': 2, b: -1, bb: -2, '♯': 1, '𝄪': 2, '♭': -1, '𝄫': -2, '♮': 0,
  };
  const acc = table[rest];
  if (acc === undefined) throw new Error(`Not a note: ${text}`);
  return note(letter, acc);
}
