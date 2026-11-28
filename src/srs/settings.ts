/** Settings the person can change. Defaults follow the brief. */
export interface Settings {
  /** Session length in minutes. */
  sessionMinutes: number;
  /** New cards per day. */
  newCardsPerDay: number;
  /** Seconds per note (or tap) for an "Easy" rating. */
  easySecondsPerTap: number;
  /** Seconds per note (or tap) for a "Good" rating. Slower but correct = "Hard". */
  goodSecondsPerTap: number;
  /** Accuracy needed on the newest key before the next key is introduced (0–1). */
  unlockAccuracy: number;
  /** How many of the latest answers on that key count for the accuracy. */
  unlockWindow: number;
  /** Spell out chord names ("half-diminished seventh") instead of symbols (m7♭5, viiø7). */
  longNames: boolean;
  /** Also ask "What is the root of the … chord?" */
  askChordRoot: boolean;
  /** Seventh chords (off by default). */
  enableSevenths: boolean;
  /** Natural and harmonic minor scales (off by default). */
  enableMinor: boolean;
  /** When these settings were last changed (ISO time). Used when merging devices. */
  updatedAt: string;
}

export const DEFAULT_SETTINGS: Settings = {
  sessionMinutes: 12,
  newCardsPerDay: 10,
  easySecondsPerTap: 2,
  goodSecondsPerTap: 5,
  unlockAccuracy: 0.8,
  unlockWindow: 20,
  longNames: false,
  askChordRoot: false,
  enableSevenths: false,
  enableMinor: false,
  updatedAt: new Date(0).toISOString(),
};
