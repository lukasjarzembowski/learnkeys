/**
 * Feedback shown after an answer: the correct answer and WHY, built from the engine.
 */
import {
  type Chord,
  type MajorKey,
  type Note,
  chordFromRoot,
  chordNotes,
  chordSymbolAscii,
  findKey,
  intervalBetween,
  intervalName,
  ordinal,
  samePianoKey,
  toDisplay,
  toneRoleName,
} from '../theory';
import { orderOfFlatsText, orderOfSharpsText, signatureAid } from './aids';
import type { CheckResult } from './check';
import { chordName, keyOf, qualityLabel, scaleName } from './names';
import type { CardDef, CardOptions, Response } from './types';

const notesText = (ns: readonly Note[]) => ns.map(toDisplay).join(' ');

function chordBreakdown(c: Chord): string {
  return c.tones.map((t) => `${toDisplay(t.note)} (${toneRoleName(t)})`).join(', ');
}

function signatureText(key: MajorKey): string {
  const n = key.signature.accidentals.length;
  if (n === 0) return `${capital(keyOf(key.tonic))} has no sharps or flats.`;
  const word = key.signature.type === 'sharps' ? (n === 1 ? 'sharp' : 'sharps') : n === 1 ? 'flat' : 'flats';
  return `${capital(keyOf(key.tonic))} has ${n} ${word}: ${notesText(key.signature.accidentals)}.`;
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Why a wrong note is wrong, compared with the right one, in a given scale. */
function wrongNoteLine(given: Note, right: Note, scaleTonic: Note, where: string): string {
  if (samePianoKey(given, right) && given.letter !== right.letter) {
    return `${toDisplay(given)} is the same piano key as ${toDisplay(right)}, but in the ${scaleName(scaleTonic)} every letter appears once, so ${where} is ${toDisplay(right)}.`;
  }
  if (given.letter === right.letter) {
    return `The letter ${right.letter} is right, but ${keyOf(scaleTonic)} has ${toDisplay(right)}, not ${toDisplay(given)}.`;
  }
  return `${capital(where)} is ${toDisplay(right)}, not ${toDisplay(given)}.`;
}

function countUp(key: MajorKey, upTo: number): string {
  return key.scale.slice(0, upTo).map((n, i) => `${toDisplay(n)} (${i + 1})`).join(', ');
}

export function explain(card: CardDef, response: Response | null, result: CheckResult | null, opts: CardOptions): string[] {
  const key = findKey(card.keyTonic);
  const t = key.tonic;
  const lines: string[] = [];
  const a = card.answer;

  switch (card.kind) {
    case 'degree':
    case 'note-degree':
    case 'note-interval': {
      const d = key.degrees[Number(card.id.split(':')[2]) - 1];
      lines.push(`The ${scaleName(t)} is ${notesText(key.scale)}.`);
      lines.push(`Its ${ordinal(d.degree)} degree is ${toDisplay(d.note)}, a ${intervalName(d.intervalFromTonic)} above ${toDisplay(t)}.`);
      if (result && !result.correct && response?.type === 'notes' && response.notes[0]) {
        lines.push(wrongNoteLine(response.notes[0], d.note, t, `the ${ordinal(d.degree)} degree`));
      }
      if (card.kind === 'note-degree' && result && !result.correct) {
        lines.push(`Count up from ${toDisplay(t)}: ${countUp(key, d.degree)}.`);
      }
      if (card.kind === 'note-interval' && result && !result.correct) {
        lines.push('Every note of a major scale is a perfect or a major interval above its tonic: the 1st, 4th and 5th are perfect; the 2nd, 3rd, 6th and 7th are major.');
      }
      break;
    }
    case 'spell-scale':
    case 'spell-natural-minor':
    case 'spell-harmonic-minor': {
      const notes = a.type === 'notes' ? a.notes : [];
      if (card.kind === 'spell-scale') {
        lines.push(`The ${scaleName(t)} is ${notesText(notes)}.`);
        lines.push('Use each letter once, with the steps whole–whole–half–whole–whole–whole–half.');
      } else if (card.kind === 'spell-natural-minor') {
        lines.push(`The ${toDisplay(key.relativeMinor)} natural minor scale is ${notesText(notes)}.`);
        lines.push(`It has the same notes as the ${scaleName(t)}, starting from its 6th degree (${toDisplay(key.relativeMinor)}).`);
      } else {
        const from = key.naturalMinor[6];
        const to = key.harmonicMinor[6];
        lines.push(`The ${toDisplay(key.relativeMinor)} harmonic minor scale is ${notesText(notes)}.`);
        lines.push(`It is the natural minor scale with the 7th raised one half step: ${toDisplay(from)} → ${toDisplay(to)}. The letter stays ${to.letter}.`);
      }
      if (result && response?.type === 'notes') {
        for (const i of result.wrongParts) {
          const given = response.notes[i];
          const right = notes[i];
          if (!given || !right) continue;
          const line = wrongNoteLine(given, right, t, `note ${i + 1}`);
          lines.push(line.startsWith('Note ') ? line : `Note ${i + 1}: ${line}`);
        }
      }
      break;
    }
    case 'chord-notes':
    case 'chord-tone': {
      const notes = a.type === 'notes' ? a.notes : [];
      const chord = chordFromId(card) ?? null;
      if (!chord) break;
      if (card.kind === 'chord-notes') {
        lines.push(`${capital(chordName(chord, opts))}: ${chordBreakdown(chord)}.`);
        lines.push(`Take every other letter from ${chord.root.letter}: ${chordNotes(chord).map((n) => n.letter).join(' ')}.`);
        if (result && response?.type === 'notes') {
          for (const i of result.wrongParts) {
            const given = response.notes[i];
            const right = chord.tones[i];
            if (!given || !right || i === 0) continue;
            const role = toneRoleName(right);
            let givenRole = '';
            try {
              if (given.letter === right.note.letter) givenRole = ` (a ${intervalName(intervalBetween(chord.root, given))} above ${toDisplay(chord.root)})`;
            } catch {
              givenRole = '';
            }
            lines.push(`Note ${i + 1}: you entered ${toDisplay(given)}${givenRole}; this chord needs a ${role}: ${toDisplay(right.note)}.`);
          }
        }
      } else {
        const tone = chord.tones.find((x) => x.note.letter === notes[0]?.letter && x.note.acc === notes[0]?.acc)!;
        const label = tone.interval ? `${ordinal(tone.interval.number)}` : 'root';
        lines.push(`The ${label} of the ${chordName(chord, opts)} is ${toDisplay(tone.note)}${tone.interval ? `, a ${intervalName(tone.interval)} above ${toDisplay(chord.root)}` : ''}.`);
        lines.push(`${capital(chordName(chord, opts))}: ${chordBreakdown(chord)}.`);
      }
      break;
    }
    case 'roman-chord':
    case 'chord-roman': {
      const degree = Number(card.id.split(':')[2]);
      const seventh = card.feature === 'sevenths';
      const dc = (seventh ? key.sevenths : key.triads)[degree - 1];
      lines.push(`The ${ordinal(degree)} degree of the ${scaleName(t)} is ${toDisplay(dc.chord.root)}.`);
      lines.push(`Stacking every other note of the scale from ${toDisplay(dc.chord.root)} gives ${notesText(chordNotes(dc.chord))}: the ${chordName(dc.chord, opts)} (${dc.roman}).`);
      if (result && !result.correct && card.kind === 'roman-chord' && response?.type === 'chord') {
        if (result.wrongParts.includes(1) && !result.wrongParts.includes(0)) {
          lines.push(`The root is right. ${chordBreakdown(dc.chord)}, so it is ${qualityLabel(dc.chord.quality, opts)}, not ${qualityLabel(response.quality, opts)}.`);
        }
      }
      if (card.kind === 'chord-roman') {
        lines.push('Roman numerals: upper case = major, lower case = minor, ° = diminished, ø = half-diminished.');
      }
      break;
    }
    case 'sig-key':
    case 'key-sig':
    case 'count': {
      lines.push(signatureText(key));
      if (card.kind === 'sig-key') {
        lines.push(`Its relative minor starts on the 6th degree of the ${scaleName(t)}: the key of ${toDisplay(key.relativeMinor)} minor.`);
      }
      const aid = signatureAid(key);
      if (aid) lines.push(aid);
      if (card.kind === 'key-sig' && key.signature.type === 'sharps') lines.push(orderOfSharpsText());
      if (card.kind === 'key-sig' && key.signature.type === 'flats') lines.push(orderOfFlatsText());
      break;
    }
  }
  return lines;
}

/** Rebuild the chord of a chord card from its ID (e.g. chord-notes:Em). */
function chordFromId(card: CardDef): Chord | undefined {
  const key = findKey(card.keyTonic);
  const sym = card.id.split(':')[1];
  const all = [...key.triads, ...key.sevenths].map((d) => d.chord);
  const found = all.find((c) => chordSymbolAscii(c) === sym);
  return found ? chordFromRoot(found.root, found.quality) : undefined;
}
