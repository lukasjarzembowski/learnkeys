import { dueToday, enabledCards, isUnlocked, localDay, newCardsToday, unlockedTonics } from '../srs/session';
import { INTRODUCTION_ORDER, toDisplay } from '../theory';
import { bestStreak, currentStreak } from '../srs/streak';
import { useEffect } from 'preact/hooks';
import { SyncLine } from './session';
import { useCards, useProgress } from './store';
import { syncNow, useSync } from './syncstore';

export function Home() {
  const state = useProgress();
  const cards = useCards(state);
  const now = new Date();
  const due = dueToday(state, cards, now).length;
  const unlocked = unlockedTonics(state, cards, state.settings);
  const fresh = enabledCards(cards, state.settings).filter(
    (c) => !state.cards[c.id] && isUnlocked(c, unlocked),
  ).length;
  const newLeft = Math.min(fresh, Math.max(0, state.settings.newCardsPerDay - newCardsToday(state, now)));
  const days = new Set(state.reviews.map((r) => localDay(new Date(r.at))));
  const next = INTRODUCTION_ORDER[unlocked.length];
  const sync = useSync();
  useEffect(() => {
    if (sync.pending) void syncNow();
  }, []);

  return (
    <main class="screen home">
      <h1>Key Trainer</h1>
      <div class="tiles">
        <div class="tile">
          <div class="big">{due}</div>
          <div>due today</div>
        </div>
        <div class="tile">
          <div class="big">{newLeft}</div>
          <div>new today</div>
        </div>
        <div class="tile">
          <div class="big">{currentStreak(days, now)}</div>
          <div>day streak</div>
          <div class="muted small-text">best: {bestStreak(days)}</div>
        </div>
      </div>
      <a class="button primary large" href="#/session">
        Start session
      </a>
      <p class="muted">
        Keys so far: {unlocked.map((t) => toDisplay(t)).join(', ')}
        {next && <> · next: {toDisplay(next)} major</>}
      </p>
      <SyncLine sync={sync} />
      <nav class="row">
        <a class="button" href="#/stats">
          Stats
        </a>
        <a class="button" href="#/settings">
          Settings
        </a>
      </nav>
    </main>
  );
}
