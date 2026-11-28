/**
 * Generates every card from the theory engine. Nothing here is typed by hand:
 * notes, chords and signatures all come from `findKey()` and friends.
 *
 * Card IDs are stable strings such as `degree:D:5` or `chord-notes:Em`.
 * Never change an existing ID format: saved progress is stored under these IDs.
 */
import {
  type Chord,
  type ChordQuality,
  type DiatonicChord,
  INTRODUCTION_ORDER,
  type MajorKey,
  type Note,
  chordNotes,
  chordSymbolAscii,
  findKey,
  intervalAbbrev,
  ordinal,
  toAscii,
  toDisplay,
} from '../theory';
import { bareRoman, chordName, keyOf, romanLabel, scaleName } from './names';
import { type CardDef, type CardKind, type CardOptions, DEFAULT_CARD_OPTIONS } from './types';

/** Interval buttons for "note → interval" questions. Minor ones are included as wrong choices. */
export const INTERVAL_CHOICES = ['P1', 'm2', 'M2', 'm3', 'M3', 'P4', 'd5', 'P5', 'm6', 'M6', 'm7', 'M7'] as const;
export const TRIAD_CHOICES: readonly ChordQuality[] = ['major', 'minor', 'diminished'];
export const SEVENTH_CHOICES: readonly ChordQuality[] = ['maj7', '7', 'm7', 'm7b5'];

const id = (n: Note) => toAscii(n);

function keyCards(key: MajorKey, opts: CardOptions): CardDef[] {
  const t = key.tonic;
  const T = id(t);
  const base = { feature: 'core' as const, keyTonic: t };
  const cards: CardDef[] = [];

  // Degrees 2–7 (the 1st degree is always the key name itself, so it is not asked).
  for (const d of key.degrees.slice(1)) {
    cards.push({
      ...base,
      id: `degree:${T}:${d.degree}`,
      kind: 'degree',
      prompt: `What is the ${ordinal(d.degree)} degree of the ${scaleName(t)}?`,
      answer: { type: 'notes', notes: [d.note] },
    });
    cards.push({
      ...base,
      id: `note-degree:${T}:${d.degree}`,
      kind: 'note-degree',
      prompt: `In the ${scaleName(t)}, ${toDisplay(d.note)} is which degree?`,
      answer: { type: 'degree', degree: d.degree },
    });
    cards.push({
      ...base,
      id: `note-interval:${T}:${d.degree}`,
      kind: 'note-interval',
      prompt: `In the ${scaleName(t)}, what is the interval from ${toDisplay(t)} up to ${toDisplay(d.note)}?`,
      answer: { type: 'interval', interval: intervalAbbrev(d.intervalFromTonic), choices: INTERVAL_CHOICES },
    });
  }

  cards.push({
    ...base,
    id: `spell-scale:${T}`,
    kind: 'spell-scale',
    prompt: `Spell the ${scaleName(t)}, starting on ${toDisplay(t)}.`,
    answer: { type: 'notes', notes: key.scale },
  });

  cards.push(...romanCards(key, key.triads, 'roman-chord', 'chord-roman', 'core', TRIAD_CHOICES, opts));

  cards.push({
    ...base,
    id: `sig-key:${T}`,
    kind: 'sig-key',
    prompt: 'Which major key has this key signature? Then name its relative minor.',
    signature: key.signature,
    answer: { type: 'key', major: t, minor: key.relativeMinor },
  });

  if (key.signature.accidentals.length > 0) {
    cards.push({
      ...base,
      id: `key-sig:${T}`,
      kind: 'key-sig',
      prompt: `Which notes are sharp or flat in ${keyOf(t)}? Tap them in the order they are written in the key signature.`,
      answer: { type: 'notes', notes: key.signature.accidentals },
    });
  }

  cards.push({
    ...base,
    id: `count:${T}`,
    kind: 'count',
    prompt: `How many sharps or flats are in ${keyOf(t)}?`,
    answer: { type: 'count', count: key.signature.accidentals.length, kind: key.signature.type },
  });

  // Hidden behind the "seventh chords" switch.
  cards.push(...romanCards(key, key.sevenths, 'roman-chord', 'chord-roman', 'sevenths', SEVENTH_CHOICES, opts));

  // Hidden behind the "minor scales" switch.
  const m = key.relativeMinor;
  const M = id(m);
  cards.push({
    ...base,
    feature: 'minor',
    id: `spell-natural-minor:${M}`,
    kind: 'spell-natural-minor',
    prompt: `Spell the ${toDisplay(m)} natural minor scale, starting on ${toDisplay(m)}.`,
    answer: { type: 'notes', notes: key.naturalMinor },
  });
  cards.push({
    ...base,
    feature: 'minor',
    id: `spell-harmonic-minor:${M}`,
    kind: 'spell-harmonic-minor',
    prompt: `Spell the ${toDisplay(m)} harmonic minor scale, starting on ${toDisplay(m)}.`,
    answer: { type: 'notes', notes: key.harmonicMinor },
  });

  return cards;
}

function romanCards(
  key: MajorKey,
  chords: readonly DiatonicChord[],
  toChordKind: CardKind,
  toRomanKind: CardKind,
  feature: 'core' | 'sevenths',
  qualities: readonly ChordQuality[],
  opts: CardOptions,
): CardDef[] {
  const t = key.tonic;
  const T = id(t);
  const suffix = feature === 'sevenths' ? '7' : '';
  const what = feature === 'sevenths' ? 'seventh chord' : 'chord';
  const choices = chords.map((c) => ({ value: c.roman, label: romanLabel(c, opts) }));
  return chords.flatMap((c) => [
    {
      id: `${toChordKind}${suffix}:${T}:${c.degree}`,
      kind: toChordKind,
      feature,
      keyTonic: t,
      prompt: `In ${keyOf(t)}, which ${what} is built on ${bareRoman(c.roman)}? Tap the root, then the quality.`,
      answer: { type: 'chord', root: c.chord.root, quality: c.chord.quality, qualities },
    },
    {
      id: `${toRomanKind}${suffix}:${T}:${c.degree}`,
      kind: toRomanKind,
      feature,
      keyTonic: t,
      prompt: `In ${keyOf(t)}, the ${chordName(c.chord, opts)} is on which Roman numeral?`,
      answer: { type: 'roman', roman: c.roman, choices },
    },
  ]);
}

/** Chord spelling cards, one per distinct chord (E minor is iii in C, vi in G, ii in D: one card). */
function chordCards(opts: CardOptions): CardDef[] {
  const seen = new Set<string>();
  const cards: CardDef[] = [];
  for (const tonic of INTRODUCTION_ORDER) {
    const key = findKey(tonic);
    const all: [DiatonicChord, 'core' | 'sevenths'][] = [
      ...key.triads.map((c) => [c, 'core'] as [DiatonicChord, 'core']),
      ...key.sevenths.map((c) => [c, 'sevenths'] as [DiatonicChord, 'sevenths']),
    ];
    for (const [dc, feature] of all) {
      const sym = chordSymbolAscii(dc.chord);
      if (seen.has(sym)) continue;
      seen.add(sym);
      cards.push(...oneChordCards(dc.chord, sym, feature, tonic, opts));
    }
  }
  return cards;
}

function oneChordCards(
  chord: Chord,
  sym: string,
  feature: 'core' | 'sevenths',
  keyTonic: Note,
  opts: CardOptions,
): CardDef[] {
  const name = chordName(chord, opts);
  const cards: CardDef[] = [
    {
      id: `chord-notes:${sym}`,
      kind: 'chord-notes',
      feature,
      keyTonic,
      prompt: `Spell the ${name}, starting from the root.`,
      answer: { type: 'notes', notes: chordNotes(chord) },
    },
  ];
  for (const tone of chord.tones) {
    const n = tone.interval ? tone.interval.number : 1;
    if (n === 1 && !opts.askChordRoot) continue;
    cards.push({
      id: `chord-tone:${sym}:${n}`,
      kind: 'chord-tone',
      feature,
      keyTonic,
      prompt: n === 1 ? `What is the root of the ${name}?` : `What is the ${ordinal(n)} of the ${name}?`,
      answer: { type: 'notes', notes: [tone.note] },
    });
  }
  return cards;
}

/**
 * All cards, in the order new cards are introduced: key by key (circle of fifths),
 * and within a key mixed by type so that new cards are interleaved too.
 */
export function generateCards(opts: CardOptions = DEFAULT_CARD_OPTIONS): CardDef[] {
  const chordByKey = new Map<string, CardDef[]>();
  for (const c of chordCards(opts)) {
    const k = id(c.keyTonic);
    chordByKey.set(k, [...(chordByKey.get(k) ?? []), c]);
  }
  const out: CardDef[] = [];
  for (const tonic of INTRODUCTION_ORDER) {
    const own = [...keyCards(findKey(tonic), opts), ...(chordByKey.get(id(tonic)) ?? [])];
    out.push(...interleaveByKind(own));
  }
  return out;
}

/** Round-robin over card kinds: degree, chord-notes, count, degree, chord-notes, … */
function interleaveByKind(cards: CardDef[]): CardDef[] {
  const groups = new Map<CardKind, CardDef[]>();
  for (const c of cards) groups.set(c.kind, [...(groups.get(c.kind) ?? []), c]);
  const queues = [...groups.values()];
  const out: CardDef[] = [];
  while (out.length < cards.length) {
    for (const q of queues) {
      const c = q.shift();
      if (c) out.push(c);
    }
  }
  return out;
}
