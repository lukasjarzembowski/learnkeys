/**
 * Text used in questions, buttons and explanations. All built from engine values.
 * Wording rule: always "C major scale", "C major chord" or "the key of C major",
 * never a bare "C major".
 */
import {
  type Chord,
  type ChordQuality,
  QUALITY_LONG_NAMES,
  chordSymbolDisplay,
  isSeventh,
  toDisplay,
  type DiatonicChord,
  type Note,
} from '../theory';
import type { CardOptions } from './types';

export function scaleName(tonic: Note): string {
  return `${toDisplay(tonic)} major scale`;
}

export function keyOf(tonic: Note): string {
  return `the key of ${toDisplay(tonic)} major`;
}

/** "E minor chord", "B diminished chord"; sevenths: "G7 chord" or "G dominant seventh chord". */
export function chordName(c: Chord, opts: Pick<CardOptions, 'longNames'>): string {
  if (isSeventh(c.quality) && !opts.longNames) return `${chordSymbolDisplay(c)} chord`;
  return `${toDisplay(c.root)} ${QUALITY_LONG_NAMES[c.quality]} chord`;
}

/** Button label for a chord quality. */
export function qualityLabel(q: ChordQuality, opts: Pick<CardOptions, 'longNames'>): string {
  if (!isSeventh(q) || opts.longNames) return QUALITY_LONG_NAMES[q];
  return q === 'm7b5' ? 'm7♭5' : q;
}

/** Roman numeral for display; with long names: "vii° (diminished)", "V7 (dominant seventh)". */
export function romanLabel(dc: DiatonicChord, opts: Pick<CardOptions, 'longNames'>): string {
  return opts.longNames ? `${dc.roman} (${QUALITY_LONG_NAMES[dc.chord.quality]})` : dc.roman;
}

/** Roman numeral without quality symbols, used in questions so they don't give away the answer. */
export function bareRoman(roman: string): string {
  return roman.replace(/(maj7|ø7|°7|7|°|\+)$/, '');
}
