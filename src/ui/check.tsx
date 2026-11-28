/**
 * Hidden check page (#/check): everything the engine computes, on one page,
 * to compare once against a textbook. Not linked from the app's menus.
 */
import {
  ALL_KEYS,
  chordNotes,
  chordSymbolDisplay,
  intervalName,
  minorKeyName,
  staffPositionText,
  toDisplay,
  type Note,
} from '../theory';
import { TrebleStaff } from './staff';

const notes = (ns: readonly Note[]) => ns.map(toDisplay).join(' ');

export function CheckScreen() {
  return (
    <main class="screen check">
      <header class="topbar">
        <a href="#/" class="small">
          ← Home
        </a>
        <span>Check page</span>
        <span />
      </header>
      <p class="muted">
        All 15 major keys as computed by the theory engine. Staves use VexFlow's built-in key-signature drawing; the
        “expected positions” come from the engine and match the answer key.
      </p>
      {ALL_KEYS.map((k) => (
        <section class="check-key">
          <h2>
            {toDisplay(k.tonic)} major / {minorKeyName(k.relativeMinor)}
          </h2>
          <TrebleStaff tonic={k.tonic} label={`Key signature of ${toDisplay(k.tonic)} major`} />
          <p>
            <b>Signature:</b>{' '}
            {k.signature.accidentals.length
              ? `${k.signature.accidentals.length} ${k.signature.type}: ${notes(k.signature.accidentals)}`
              : 'none'}
            <br />
            <b>Expected staff positions:</b> {k.trebleClefPositions.map(staffPositionText).join(', ') || '–'}
          </p>
          <p>
            <b>{toDisplay(k.tonic)} major scale:</b> {notes(k.scale)}
            <br />
            <b>Intervals from the tonic:</b> {k.degrees.map((d) => `${d.degree} ${toDisplay(d.note)} = ${intervalName(d.intervalFromTonic)}`).join(' · ')}
          </p>
          <table>
            <thead>
              <tr>
                <th>Roman</th>
                <th>Triad</th>
                <th>Notes</th>
                <th>Seventh</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {k.triads.map((t, i) => (
                <tr>
                  <td>{t.roman}</td>
                  <td>{chordSymbolDisplay(t.chord)}</td>
                  <td>{notes(chordNotes(t.chord))}</td>
                  <td>
                    {k.sevenths[i].roman} = {chordSymbolDisplay(k.sevenths[i].chord)}
                  </td>
                  <td>{notes(chordNotes(k.sevenths[i].chord))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            <b>{toDisplay(k.relativeMinor)} natural minor:</b> {notes(k.naturalMinor)}
            <br />
            <b>{toDisplay(k.relativeMinor)} harmonic minor:</b> {notes(k.harmonicMinor)}
          </p>
        </section>
      ))}
    </main>
  );
}
