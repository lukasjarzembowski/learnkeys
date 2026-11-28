import type { Settings } from '../srs/settings';
import { getState, setState, useProgress } from './store';
import { SyncSettings } from './syncsettings';
import { markPending } from './syncstore';

type NumKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];
type BoolKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

const NUMBERS: { key: NumKey; label: string; min: number; max: number; step: number; percent?: boolean }[] = [
  { key: 'sessionMinutes', label: 'Session length (minutes)', min: 1, max: 60, step: 1 },
  { key: 'newCardsPerDay', label: 'New cards per day', min: 0, max: 100, step: 1 },
  { key: 'easySecondsPerTap', label: '“Easy” if faster than (seconds per note)', min: 0.5, max: 30, step: 0.5 },
  { key: 'goodSecondsPerTap', label: '“Good” if faster than (seconds per note), else “Hard”', min: 1, max: 60, step: 0.5 },
  { key: 'unlockAccuracy', label: 'Accuracy needed to introduce the next key (%)', min: 50, max: 100, step: 5, percent: true },
  { key: 'unlockWindow', label: '…measured over the last N answers on that key', min: 5, max: 100, step: 1 },
];

const SWITCHES: { key: BoolKey; label: string }[] = [
  { key: 'enableSevenths', label: 'Seventh chords (Imaj7, ii7, …, viiø7)' },
  { key: 'enableMinor', label: 'Relative minor scales (natural and harmonic minor; adds the 𝄫 / 𝄪 row)' },
  { key: 'longNames', label: 'Spell out chord names (e.g. “half-diminished seventh” instead of m7♭5)' },
  { key: 'askChordRoot', label: 'Also ask for the root in “one chord note” questions' },
];

export function SettingsScreen() {
  const state = useProgress();
  const s = state.settings;
  const update = async (patch: Partial<Settings>) => {
    await setState({ ...getState(), settings: { ...getState().settings, ...patch, updatedAt: new Date().toISOString() } });
    markPending();
  };

  return (
    <main class="screen settings">
      <header class="topbar">
        <a href="#/" class="small">
          ← Home
        </a>
        <span>Settings</span>
        <span />
      </header>
      <section>
        {NUMBERS.map((n) => (
          <label class="setting">
            <span>{n.label}</span>
            <input
              type="number"
              inputMode="decimal"
              min={n.min}
              max={n.max}
              step={n.step}
              value={n.percent ? Math.round(s[n.key] * 100) : s[n.key]}
              onChange={(e) => {
                let v = Number((e.target as HTMLInputElement).value);
                if (!Number.isFinite(v)) return;
                v = Math.min(n.max, Math.max(n.min, v));
                void update({ [n.key]: n.percent ? v / 100 : v } as Partial<Settings>);
              }}
            />
          </label>
        ))}
      </section>
      <section>
        <h3>Extra topics and display</h3>
        {SWITCHES.map((sw) => (
          <label class="setting switch">
            <input type="checkbox" checked={s[sw.key]} onChange={(e) => void update({ [sw.key]: (e.target as HTMLInputElement).checked } as Partial<Settings>)} />
            <span>{sw.label}</span>
          </label>
        ))}
      </section>
      <p class="muted">Changes are saved immediately on this device.</p>
      <SyncSettings />
    </main>
  );
}
