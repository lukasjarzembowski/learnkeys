/**
 * The drill screen: one question at a time, then feedback.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { answerText, checkAnswer, tapCount, type CheckResult } from '../cards/check';
import { explain } from '../cards/explain';
import { qualityLabel } from '../cards/names';
import type { CardDef, Response } from '../cards/types';
import { autoRating, type RatingName } from '../srs/rating';
import { overrideRating, pendingLesson, pickNext, recordAnswer } from '../srs/session';
import type { ReviewEntry, StoredCard } from '../srs/state';
import { toAscii, toDisplay } from '../theory';
import { AnswerInput, useKeys } from './inputs';
import { Lesson } from './lesson';
import { markPending, syncNow, useSync } from './syncstore';
import { TrebleStaff } from './staff';
import { getState, setState, useCards, useProgress } from './store';

interface Feedback {
  card: CardDef;
  response: Response;
  result: CheckResult;
  entry: ReviewEntry;
  previous: StoredCard | undefined;
  rating: RatingName;
  elapsedMs: number;
}

const RATINGS: { value: RatingName; label: string; key: string }[] = [
  { value: 'again', label: 'Again', key: 'q' },
  { value: 'hard', label: 'Hard', key: 'w' },
  { value: 'good', label: 'Good', key: 'e' },
  { value: 'easy', label: 'Easy', key: 'r' },
];

export function SessionScreen() {
  const state = useProgress();
  const cards = useCards(state);
  const opts = { longNames: state.settings.longNames, askChordRoot: state.settings.askChordRoot };
  const startedAt = useRef(Date.now());
  const shownAt = useRef(performance.now());
  const [last, setLast] = useState<CardDef | null>(null);
  const [current, setCurrent] = useState<CardDef | null>(() => pickNext(state, cards, new Date(), null));
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [answered, setAnswered] = useState(0);
  const lesson = pendingLesson(state, cards);
  const limitMs = state.settings.sessionMinutes * 60_000;

  // Start the timer when a question appears.
  useEffect(() => {
    shownAt.current = performance.now();
  }, [current?.id, lesson ? toAscii(lesson) : '']);

  async function submit(response: Response) {
    if (!current || feedback) return;
    const elapsedMs = Math.round(performance.now() - shownAt.current);
    const result = checkAnswer(current.answer, response);
    const rating = autoRating(result.correct, elapsedMs, tapCount(current.answer), state.settings);
    const rec = recordAnswer(getState(), current, result.correct, elapsedMs, rating, new Date());
    setFeedback({ card: current, response, result, entry: rec.entry, previous: rec.previous, rating, elapsedMs });
    setAnswered((n) => n + 1);
    await setState(rec.state);
    markPending();
  }

  async function changeRating(r: RatingName) {
    if (!feedback || r === feedback.rating) return;
    setFeedback({ ...feedback, rating: r });
    await setState(overrideRating(getState(), feedback.entry, feedback.previous, r));
    markPending();
  }

  function next() {
    const s = getState();
    const timeUp = Date.now() - startedAt.current >= limitMs;
    setLast(feedback?.card ?? null);
    setFeedback(null);
    setCurrent(timeUp ? null : pickNext(s, cards, new Date(), feedback?.card ?? null));
  }

  useKeys(
    (e) => {
      if (!feedback) return;
      if (e.key === 'Enter' || e.key === ' ') {
        next();
        e.preventDefault();
      }
      const r = RATINGS.find((x) => x.key === e.key);
      if (r) void changeRating(r.value);
    },
    !!feedback,
  );

  if (lesson) {
    return (
      <main class="screen">
        <TopBar answered={answered} startedAt={startedAt.current} limitMs={limitMs} />
        <Lesson
          tonic={lesson}
          longNames={opts.longNames}
          onDone={async () => {
            const s = getState();
            await setState({ ...s, lessonsSeen: [...s.lessonsSeen, toAscii(lesson)] });
            markPending();
            setCurrent(pickNext(getState(), cards, new Date(), last));
          }}
        />
      </main>
    );
  }

  if (!current && !feedback) {
    return <SessionDone answered={answered} />;
  }

  const card = feedback?.card ?? current!;
  return (
    <main class="screen">
      <TopBar answered={answered} startedAt={startedAt.current} limitMs={limitMs} />
      <section class="question">
        <p class="prompt">{card.prompt}</p>
        {card.signature && <TrebleStaff tonic={card.keyTonic} label="Treble staff with a key signature" />}
      </section>
      {feedback ? (
        <FeedbackPanel feedback={feedback} opts={opts} onRate={changeRating} onNext={next} />
      ) : (
        <AnswerInput
          key={card.id + answered}
          answer={card.answer}
          showDoubles={state.settings.enableMinor}
          longNames={opts.longNames}
          onSubmit={submit}
        />
      )}
    </main>
  );
}

function TopBar(props: { answered: number; startedAt: number; limitMs: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, props.limitMs - (Date.now() - props.startedAt));
  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  return (
    <header class="topbar">
      <a href="#/" class="small">
        ✕ End
      </a>
      <span>{props.answered} answered</span>
      <span>
        {m}:{String(s).padStart(2, '0')} left
      </span>
    </header>
  );
}

function ResponseView(props: { feedback: Feedback; opts: { longNames: boolean } }) {
  const { response, result } = props.feedback;
  const bad = (i: number) => (result.wrongParts.includes(i) ? 'wrong' : 'right');
  switch (response.type) {
    case 'notes':
      return (
        <span>
          {response.notes.map((n, i) => (
            <span class={`given ${bad(i)}`}>{toDisplay(n)}</span>
          ))}
        </span>
      );
    case 'chord':
      return (
        <span>
          <span class={`given ${bad(0)}`}>{toDisplay(response.root)}</span>{' '}
          <span class={`given ${bad(1)}`}>{qualityLabel(response.quality, props.opts)}</span>
        </span>
      );
    case 'key':
      return (
        <span>
          <span class={`given ${bad(0)}`}>{toDisplay(response.major)} major</span> /{' '}
          <span class={`given ${bad(1)}`}>{toDisplay(response.minor)} minor</span>
        </span>
      );
    default: {
      const text =
        response.type === 'count'
          ? answerText({ type: 'count', count: response.count, kind: response.kind }, props.opts)
          : response.type === 'degree'
            ? String(response.degree)
            : response.type === 'interval'
              ? answerText({ type: 'interval', interval: response.interval, choices: [] }, props.opts)
              : (props.feedback.card.answer.type === 'roman'
                  ? props.feedback.card.answer.choices.find((c) => c.value === response.roman)?.label
                  : response.roman) ?? response.roman;
      return <span class={`given ${bad(0)}`}>{text}</span>;
    }
  }
}

function FeedbackPanel(props: {
  feedback: Feedback;
  opts: { longNames: boolean; askChordRoot: boolean };
  onRate: (r: RatingName) => void;
  onNext: () => void;
}) {
  const f = props.feedback;
  const lines = useMemo(() => explain(f.card, f.response, f.result, props.opts), [f.entry.id]);
  return (
    <section class={`feedback ${f.result.correct ? 'ok' : 'bad'}`}>
      <p class="verdict">
        {f.result.correct ? '✓ Correct' : '✗ Not quite'} <span class="muted">({(f.elapsedMs / 1000).toFixed(1)} s)</span>
      </p>
      <p>
        Your answer: <ResponseView feedback={f} opts={props.opts} />
      </p>
      {!f.result.correct && (
        <p>
          Correct answer: <b>{answerText(f.card.answer, props.opts)}</b>
        </p>
      )}
      {(f.card.kind === 'key-sig' || f.card.kind === 'count') && <TrebleStaff tonic={f.card.keyTonic} />}
      <ul class="explain">
        {lines.map((l) => (
          <li>{l}</li>
        ))}
      </ul>
      <div class="ratings">
        <span class="muted">Rating:</span>
        {RATINGS.map((r) => (
          <button type="button" class={`rating ${f.rating === r.value ? 'selected' : ''}`} onClick={() => props.onRate(r.value)}>
            {r.label}
            <kbd>{r.key}</kbd>
          </button>
        ))}
      </div>
      <button type="button" class="button primary large" onClick={props.onNext} autofocus>
        Next <kbd>Enter</kbd>
      </button>
    </section>
  );
}

function SessionDone(props: { answered: number }) {
  const sync = useSync();
  // Sync after each session (does nothing if sync is not set up).
  useEffect(() => {
    void syncNow();
  }, []);
  return (
    <main class="screen center">
      <h2>Session done</h2>
      <p>{props.answered} answers. Your progress is saved on this device.</p>
      <SyncLine sync={sync} />
      <a class="button primary large" href="#/">
        Home
      </a>
    </main>
  );
}

export function SyncLine(props: { sync: ReturnType<typeof useSync> }) {
  const s = props.sync;
  if (!s.token) return null;
  if (s.running) return <p class="muted">Syncing…</p>;
  if (s.lastError) return <p class="sync-error">Sync: {s.lastError}</p>;
  if (s.lastSyncAt) return <p class="muted">Last sync: {new Date(s.lastSyncAt).toLocaleString()}</p>;
  return <p class="muted">Not synced yet.</p>;
}
