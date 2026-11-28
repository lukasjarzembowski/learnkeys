import { tapCount } from '../cards/check';
import { enabledCards, localDay, unlockedTonics } from '../srs/session';
import { State } from '../srs/state';
import { computeStats } from '../srs/stats';
import { sameNote, toDisplay } from '../theory';
import { useCards, useProgress } from './store';

export function StatsScreen() {
  const state = useProgress();
  const cards = useCards(state);
  const stats = computeStats(state, enabledCards(cards, state.settings), new Date(), tapCount);
  const unlocked = unlockedTonics(state, cards, state.settings);
  const maxCount = Math.max(1, ...stats.calendar.map((d) => d.count));
  const byId = new Map(cards.map((c) => [c.id, c]));

  return (
    <main class="screen stats">
      <header class="topbar">
        <a href="#/" class="small">
          ← Home
        </a>
        <span>Stats</span>
        <span />
      </header>

      <h3>Practice calendar (last 12 weeks)</h3>
      <div class="calendar">
        {stats.calendar.map((d) => (
          <span
            class="day"
            title={`${d.day}: ${d.count} answers`}
            style={{ opacity: d.count ? 0.25 + (0.75 * d.count) / maxCount : 1 }}
            data-empty={d.count === 0 ? '' : undefined}
          />
        ))}
      </div>
      <p class="muted">Today: {stats.calendar.find((d) => d.day === localDay(new Date()))?.count ?? 0} answers.</p>

      <h3>Mastery per key</h3>
      <table>
        <thead>
          <tr>
            <th>Key</th>
            <th>Seen</th>
            <th>Mastered</th>
            <th>Recent accuracy</th>
          </tr>
        </thead>
        <tbody>
          {stats.perKey
            .filter((k) => unlocked.some((t) => sameNote(t, k.tonic)))
            .map((k) => (
              <tr>
                <td>{toDisplay(k.tonic)} major</td>
                <td>
                  {k.seen}/{k.total}
                </td>
                <td>{k.mastered}</td>
                <td>{k.accuracy === null ? '–' : `${Math.round(k.accuracy * 100)}%`}</td>
              </tr>
            ))}
        </tbody>
      </table>
      <p class="muted">“Mastered” = in long-term review and expected to be remembered for 3 weeks or more.</p>

      <h3>Slowest cards</h3>
      <CardList rows={stats.slowest.map((r) => [byId.get(r.cardId)?.prompt ?? r.cardId, `${(r.msPerTap / 1000).toFixed(1)} s per note`])} />
      <h3>Most missed</h3>
      <CardList rows={stats.mostMissed.map((r) => [byId.get(r.cardId)?.prompt ?? r.cardId, `${r.misses} × wrong`])} />
      <p class="muted">
        {Object.values(state.cards).filter((c) => c.state === State.Review).length} cards in long-term review, {state.reviews.length} answers in total.
      </p>
    </main>
  );
}

function CardList(props: { rows: [string, string][] }) {
  if (!props.rows.length) return <p class="muted">Nothing yet.</p>;
  return (
    <ol class="cardlist">
      {props.rows.map(([a, b]) => (
        <li>
          {a} <span class="muted">({b})</span>
        </li>
      ))}
    </ol>
  );
}
