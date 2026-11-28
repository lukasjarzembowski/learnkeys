/**
 * Memory aids. Each aid is only shown when the engine confirms it holds for the key,
 * so an aid can never teach something false.
 */
import {
  type MajorKey,
  ORDER_OF_FLATS,
  ORDER_OF_SHARPS,
  noteAbove,
  sameNote,
  toDisplay,
} from '../theory';

/** The order-of-sharps sentence. Its first letters are checked against ORDER_OF_SHARPS in the tests. */
export const SHARPS_MNEMONIC = 'Father Charles Goes Down And Ends Battle';

export function orderOfSharpsText(): string {
  return `Sharps are always added in the order ${ORDER_OF_SHARPS.join(' ')}: “${SHARPS_MNEMONIC}”.`;
}

export function orderOfFlatsText(): string {
  return `Flats are always added in the order ${ORDER_OF_FLATS.join(' ')}: the order of sharps backwards (“Battle Ends And Down Goes Charles' Father”).`;
}

/** Is the last sharp one half step (next letter, one semitone) below the key name? */
export function lastSharpRuleHolds(key: MajorKey): boolean {
  const acc = key.signature.accidentals;
  return key.signature.type === 'sharps' && sameNote(noteAbove(acc[acc.length - 1], 1, 1), key.tonic);
}

/** Is the second-to-last flat the key name? */
export function secondLastFlatRuleHolds(key: MajorKey): boolean {
  const acc = key.signature.accidentals;
  return key.signature.type === 'flats' && acc.length >= 2 && sameNote(acc[acc.length - 2], key.tonic);
}

/** The memory aid for finding this key from its signature. */
export function signatureAid(key: MajorKey): string {
  const acc = key.signature.accidentals;
  const t = toDisplay(key.tonic);
  if (key.signature.type === 'none') return `No sharps or flats: the key of ${t} major.`;
  if (lastSharpRuleHolds(key)) {
    return `Sharp keys: the last sharp (${toDisplay(acc[acc.length - 1])}) is one half step below the key name, ${t}.`;
  }
  if (secondLastFlatRuleHolds(key)) {
    return `Flat keys: the second-to-last flat (${toDisplay(acc[acc.length - 2])}) is the key name.`;
  }
  if (key.signature.type === 'flats' && acc.length === 1) {
    return `One flat (${toDisplay(acc[0])}) is the key of ${t} major: this one has to be memorised.`;
  }
  return '';
}
