/**
 * Card = one fact to remember, with a stable ID so progress survives app updates.
 * Everything in a card (question text, answer, explanation) comes from the theory engine.
 */
import type { ChordQuality, KeySignature, Note } from '../theory';

/** Which Settings switch a card belongs to. "core" cards are always on. */
export type Feature = 'core' | 'sevenths' | 'minor';

export type CardKind =
  | 'degree' // 5th degree of the D major scale → A
  | 'note-degree' // In the D major scale, A is degree → 5
  | 'note-interval' // In the D major scale, D up to A → perfect 5th
  | 'spell-scale' // Spell the E♭ major scale
  | 'chord-notes' // Notes of the A major chord → A C♯ E
  | 'chord-tone' // The 3rd of the B minor chord → D
  | 'roman-chord' // In the key of G major, the chord on vi → E minor
  | 'chord-roman' // In the key of G major, the E minor chord is on → vi
  | 'sig-key' // key signature → major key, then relative minor
  | 'key-sig' // Which notes are sharp/flat in A♭ major → B♭ E♭ A♭ D♭
  | 'count' // How many sharps or flats in B major → 5 ♯
  | 'spell-natural-minor'
  | 'spell-harmonic-minor';

/** The correct answer, and what kind of input the screen should show. */
export type Answer =
  | { type: 'notes'; notes: readonly Note[] }
  | { type: 'degree'; degree: number }
  | { type: 'interval'; interval: string; choices: readonly string[] }
  | { type: 'roman'; roman: string; choices: readonly { value: string; label: string }[] }
  | { type: 'chord'; root: Note; quality: ChordQuality; qualities: readonly ChordQuality[] }
  | { type: 'key'; major: Note; minor: Note }
  | { type: 'count'; count: number; kind: 'sharps' | 'flats' | 'none' };

/** What the person entered. Same shapes as Answer, without the choices. */
export type Response =
  | { type: 'notes'; notes: readonly Note[] }
  | { type: 'degree'; degree: number }
  | { type: 'interval'; interval: string }
  | { type: 'roman'; roman: string }
  | { type: 'chord'; root: Note; quality: ChordQuality }
  | { type: 'key'; major: Note; minor: Note }
  | { type: 'count'; count: number; kind: 'sharps' | 'flats' | 'none' };

export interface CardDef {
  readonly id: string;
  readonly kind: CardKind;
  readonly feature: Feature;
  /** The major key this card is introduced with (cards unlock key by key). */
  readonly keyTonic: Note;
  /** Question text. */
  readonly prompt: string;
  /** Key signature to draw with the question (signature → key cards). */
  readonly signature?: KeySignature;
  readonly answer: Answer;
}

export interface CardOptions {
  /** Show chord names spelled out (e.g. "dominant seventh") instead of symbols. */
  longNames: boolean;
  /** Also ask for the root of a chord in "one chord note" cards. */
  askChordRoot: boolean;
}

export const DEFAULT_CARD_OPTIONS: CardOptions = { longNames: false, askChordRoot: false };
