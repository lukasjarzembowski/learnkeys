/**
 * Answer inputs: the note grid and the button rows.
 *
 * Keyboard shortcuts on a computer:
 *   notes:   letter = natural; "=" (or "#") before the letter = sharp, "-" = flat,
 *            press it twice for 𝄪 / 𝄫; Shift + letter = sharp.
 *            Backspace removes the last note.
 *   buttons: the key shown in the corner of each button.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { type Accidental, LETTERS, type Letter, type Note, accidentalSymbol, note, toDisplay } from '../theory';
import type { Answer, Response } from '../cards/types';
import { qualityLabel } from '../cards/names';
import { intervalName, parseIntervalAbbrev } from '../theory';

export function useKeys(handler: (e: KeyboardEvent) => void, active = true) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
      ref.current(e);
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [active]);
}

// ---------- Note grid ----------

export function NoteGrid(props: { onNote: (n: Note) => void; showDoubles: boolean; active?: boolean }) {
  const [pending, setPending] = useState<Accidental>(0);
  const rows: Accidental[] = props.showDoubles ? [-2, -1, 0, 1, 2] : [-1, 0, 1];

  useKeys((e) => {
    if (e.key === '-') {
      setPending((p) => (p === -1 ? -2 : -1));
      e.preventDefault();
      return;
    }
    if (e.key === '=' || e.key === '#' || e.key === '+') {
      setPending((p) => (p === 1 ? 2 : 1));
      e.preventDefault();
      return;
    }
    const letter = e.key.toUpperCase() as Letter;
    if (e.key.length === 1 && LETTERS.includes(letter)) {
      let acc: Accidental = e.shiftKey && pending === 0 ? 1 : pending;
      if (!props.showDoubles && Math.abs(acc) === 2) acc = (acc / 2) as Accidental;
      props.onNote(note(letter, acc));
      setPending(0);
      e.preventDefault();
    }
  }, props.active !== false);

  return (
    <div class="note-grid" style={{ gridTemplateRows: `repeat(${rows.length}, 1fr)` }}>
      {rows.map((acc) =>
        LETTERS.map((l) => (
          <button
            type="button"
            class={`note ${acc === 0 ? 'natural' : ''} ${pending === acc && acc !== 0 ? 'pending' : ''}`}
            onClick={() => props.onNote(note(l, acc))}
            aria-label={toDisplay(note(l, acc))}
          >
            {l}
            <span class="acc">{acc === 0 ? '♮' : accidentalSymbol(acc)}</span>
          </button>
        )),
      )}
    </div>
  );
}

// ---------- Choice buttons ----------

export interface Choice {
  value: string;
  label: string;
}

const SHORTCUTS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];

export function ChoiceButtons(props: { choices: readonly Choice[]; onPick: (v: string) => void; keys?: readonly string[]; active?: boolean }) {
  const keys = props.keys ?? SHORTCUTS;
  useKeys((e) => {
    const i = keys.indexOf(e.key);
    if (i >= 0 && i < props.choices.length) {
      props.onPick(props.choices[i].value);
      e.preventDefault();
    }
  }, props.active !== false);
  return (
    <div class={`choices ${props.choices.length > 7 ? 'many' : ''}`}>
      {props.choices.map((c, i) => (
        <button type="button" class="choice" onClick={() => props.onPick(c.value)}>
          {c.label}
          {keys[i] && <kbd>{keys[i]}</kbd>}
        </button>
      ))}
    </div>
  );
}

// ---------- One input per answer type ----------

export function AnswerInput(props: {
  answer: Answer;
  showDoubles: boolean;
  longNames: boolean;
  onSubmit: (r: Response) => void;
}) {
  const a = props.answer;
  switch (a.type) {
    case 'notes':
      return <NotesInput count={a.notes.length} showDoubles={props.showDoubles} onSubmit={(notes) => props.onSubmit({ type: 'notes', notes })} />;
    case 'degree':
      return (
        <ChoiceButtons
          choices={[1, 2, 3, 4, 5, 6, 7].map((d) => ({ value: String(d), label: String(d) }))}
          onPick={(v) => props.onSubmit({ type: 'degree', degree: Number(v) })}
        />
      );
    case 'interval':
      return (
        <ChoiceButtons
          choices={a.choices.map((v) => ({ value: v, label: intervalName(parseIntervalAbbrev(v)) }))}
          onPick={(v) => props.onSubmit({ type: 'interval', interval: v })}
        />
      );
    case 'roman':
      return <ChoiceButtons choices={a.choices} onPick={(v) => props.onSubmit({ type: 'roman', roman: v })} />;
    case 'chord':
      return <ChordInput answer={a} showDoubles={props.showDoubles} longNames={props.longNames} onSubmit={props.onSubmit} />;
    case 'key':
      return <KeyInput showDoubles={props.showDoubles} onSubmit={props.onSubmit} />;
    case 'count':
      return <CountInput onSubmit={props.onSubmit} />;
  }
}

function Slots(props: { notes: readonly Note[]; count: number }) {
  return (
    <div class="slots">
      {Array.from({ length: props.count }, (_, i) => (
        <span class={`slot ${props.notes[i] ? 'filled' : ''}`}>{props.notes[i] ? toDisplay(props.notes[i]) : '·'}</span>
      ))}
    </div>
  );
}

function NotesInput(props: { count: number; showDoubles: boolean; onSubmit: (n: Note[]) => void }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const add = (n: Note) => {
    const next = [...notes, n];
    if (next.length >= props.count) {
      setNotes([]);
      props.onSubmit(next);
    } else setNotes(next);
  };
  useKeys((e) => {
    if (e.key === 'Backspace') {
      setNotes((ns) => ns.slice(0, -1));
      e.preventDefault();
    }
  });
  return (
    <div>
      {props.count > 1 && (
        <div class="row center">
          <Slots notes={notes} count={props.count} />
          <button type="button" class="small" disabled={!notes.length} onClick={() => setNotes(notes.slice(0, -1))}>
            ⌫ Undo
          </button>
        </div>
      )}
      <NoteGrid onNote={add} showDoubles={props.showDoubles} />
    </div>
  );
}

function ChordInput(props: {
  answer: Extract<Answer, { type: 'chord' }>;
  showDoubles: boolean;
  longNames: boolean;
  onSubmit: (r: Response) => void;
}) {
  const [root, setRoot] = useState<Note | null>(null);
  return root ? (
    <div>
      <p class="step">
        Root: <b>{toDisplay(root)}</b>. Now the quality:
      </p>
      <ChoiceButtons
        choices={props.answer.qualities.map((q) => ({ value: q, label: qualityLabel(q, props) }))}
        onPick={(q) => props.onSubmit({ type: 'chord', root, quality: q as typeof props.answer.quality })}
      />
    </div>
  ) : (
    <div>
      <p class="step">Tap the root:</p>
      <NoteGrid onNote={setRoot} showDoubles={props.showDoubles} />
    </div>
  );
}

function KeyInput(props: { showDoubles: boolean; onSubmit: (r: Response) => void }) {
  const [major, setMajor] = useState<Note | null>(null);
  return (
    <div>
      <p class="step">
        {major ? (
          <>
            Major key: <b>{toDisplay(major)} major</b>. Now tap its relative minor:
          </>
        ) : (
          'Tap the major key:'
        )}
      </p>
      <NoteGrid
        key={major ? 'minor' : 'major'}
        showDoubles={props.showDoubles}
        onNote={(n) => (major ? props.onSubmit({ type: 'key', major, minor: n }) : setMajor(n))}
      />
    </div>
  );
}

function CountInput(props: { onSubmit: (r: Response) => void }) {
  const [count, setCount] = useState<number | null>(null);
  if (count === null) {
    return (
      <ChoiceButtons
        choices={[0, 1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: String(n) }))}
        keys={['0', '1', '2', '3', '4', '5', '6', '7']}
        onPick={(v) => (v === '0' ? props.onSubmit({ type: 'count', count: 0, kind: 'none' }) : setCount(Number(v)))}
      />
    );
  }
  return (
    <div>
      <p class="step">
        <b>{count}</b>: sharps or flats?
      </p>
      <ChoiceButtons
        choices={[
          { value: 'sharps', label: '♯ sharps' },
          { value: 'flats', label: '♭ flats' },
        ]}
        keys={['=', '-']}
        onPick={(v) => props.onSubmit({ type: 'count', count, kind: v as 'sharps' | 'flats' })}
      />
    </div>
  );
}
