/**
 * Scales.
 *
 * Every 7-note scale here uses each letter exactly once (C D E F G A B,
 * starting from the tonic's letter) and follows a fixed step pattern.
 * That rule is why F♯ major contains E♯ (not F) and C♭ major contains F♭ (not E).
 */
import { type Note, noteAbove } from './note';
import { MAJOR_STEPS } from './interval';

/** Natural minor: whole–half–whole–whole–half–whole–whole. */
export const NATURAL_MINOR_STEPS = [2, 1, 2, 2, 1, 2, 2] as const;

/** Build a 7-note scale from a tonic and a step pattern, one letter per degree. */
export function buildScale(tonic: Note, steps: readonly number[]): Note[] {
  const notes: Note[] = [];
  let semis = 0;
  for (let degree = 0; degree < 7; degree++) {
    notes.push(noteAbove(tonic, degree, semis));
    semis += steps[degree];
  }
  return notes;
}

export function majorScale(tonic: Note): Note[] {
  return buildScale(tonic, MAJOR_STEPS);
}

export function naturalMinorScale(tonic: Note): Note[] {
  return buildScale(tonic, NATURAL_MINOR_STEPS);
}

/** Harmonic minor = natural minor with the 7th degree raised by one semitone (same letter). */
export function harmonicMinorScale(tonic: Note): Note[] {
  const scale = naturalMinorScale(tonic);
  const seventh = scale[6];
  return [...scale.slice(0, 6), noteAbove(seventh, 0, 1)];
}
